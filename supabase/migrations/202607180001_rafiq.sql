-- Preserve existing session and subject rows. Remove redundant permissive policies.
drop policy sessions_own on public.study_sessions;
drop policy subjects_own on public.subjects;
drop policy "Users can update own profile" on public.profiles;
drop policy "Users can view own profile" on public.profiles;
alter policy "Users manage own sessions" on public.study_sessions to authenticated
 using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id and (subject_id is null or exists
 (select 1 from public.subjects s where s.id=subject_id and s.user_id=(select auth.uid()))));
alter policy "Users manage own subjects" on public.subjects to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
alter policy profiles_own on public.profiles to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
create index friendships_sender on public.friendships(requester_id,status);
create index friendships_receiver on public.friendships(addressee_id,status);
create index study_history on public.study_sessions(user_id,started_at desc,id);
revoke execute on function public.handle_new_user() from public,anon,authenticated;

create function public.clean_presence() returns trigger language plpgsql set search_path='' as $$
begin
 if new.share_subject is not true or new.is_studying is not true then new.subject_name:=null; end if;
 if new.last_seen > now() then new.last_seen:=now(); end if;
 return new;
end $$;
revoke execute on function public.clean_presence() from public,anon,authenticated;
create trigger protect_presence before insert or update on public.study_presence for each row execute function public.clean_presence();
update public.study_presence set subject_name=null where subject_name is not null and (share_subject is not true or is_studying is not true);
alter publication supabase_realtime add table public.study_presence;

create table public.student_blocks (
 owner_id uuid default auth.uid() references public.profiles(id) on delete cascade,
 target_id uuid references public.profiles(id) on delete cascade,
 primary key(owner_id,target_id), check(owner_id<>target_id));
create index blocks_target on public.student_blocks(target_id);
alter table public.student_blocks enable row level security;
revoke all on public.student_blocks from public,anon,authenticated;
grant select,insert,delete on public.student_blocks to authenticated;
create policy owner_blocks on public.student_blocks for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create function public.guard_friendship() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and (old.requester_id,old.addressee_id,old.id) is distinct from (new.requester_id,new.addressee_id,new.id) then raise exception 'Invalid friendship change'; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(new.requester_id,new.addressee_id)::text||greatest(new.requester_id,new.addressee_id)::text,0));
 if exists(select 1 from public.student_blocks where (owner_id,target_id) in ((new.requester_id,new.addressee_id),(new.addressee_id,new.requester_id))) then raise exception 'Request unavailable'; end if;
 return new;
end $$;
create trigger guard_friendship before insert or update on public.friendships for each row execute function public.guard_friendship();
create function public.end_blocked_friendship() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(least(new.owner_id,new.target_id)::text||greatest(new.owner_id,new.target_id)::text,0));
 delete from public.friendships where (requester_id,addressee_id) in ((new.owner_id,new.target_id),(new.target_id,new.owner_id));
 return new;
end $$;
create trigger block_student after insert on public.student_blocks for each row execute function public.end_blocked_friendship();
revoke execute on function public.guard_friendship(), public.end_blocked_friendship() from public,anon,authenticated;
grant delete on public.friendships to authenticated;
create policy remove_relationship on public.friendships for delete to authenticated using
 ((select auth.uid())=requester_id or ((select auth.uid())=addressee_id and status in ('accepted','rejected')));
create or replace function public.search_students(p_username text) returns table(user_id uuid,username text,display_name text)
 language sql stable security definer set search_path='' as $$
 select p.id,p.username::text,p.display_name::text from public.profiles p
 where p.id<>auth.uid() and lower(p.username)=lower(trim(p_username))
 and not exists(select 1 from public.student_blocks where (owner_id,target_id) in ((auth.uid(),p.id),(p.id,auth.uid()))) limit 1
$$;
create function public.friend_totals(p_since timestamptz) returns table(user_id uuid,display_name text,total_ms bigint)
 language sql stable security definer set search_path='' as $$
 select p.id,p.display_name::text,coalesce(sum(s.duration_seconds),0)::bigint*1000
 from public.profiles p left join public.study_sessions s on s.user_id=p.id and s.started_at>=p_since and s.started_at<=now()
 where p.id=auth.uid() or exists(select 1 from public.friendships f where f.status='accepted'
 and (f.requester_id,f.addressee_id) in ((auth.uid(),p.id),(p.id,auth.uid())))
 group by p.id,p.display_name order by 3 desc
$$;
revoke execute on function public.friend_totals(timestamptz),public.search_students(text) from public,anon;
grant execute on function public.friend_totals(timestamptz),public.search_students(text) to authenticated;
