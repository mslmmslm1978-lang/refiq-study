create function public.my_relations() returns table(kind text, item_id uuid, label text)
language sql stable security definer set search_path='' as $$
 select 'sent',f.id,coalesce(p.username,p.display_name,'طالب')::text
 from public.friendships f join public.profiles p on p.id=f.addressee_id
 where f.requester_id=auth.uid() and f.status='pending'
 union all
 select 'blocked',b.target_id,coalesce(p.username,p.display_name,'طالب')::text
 from public.student_blocks b join public.profiles p on p.id=b.target_id
 where b.owner_id=auth.uid()
$$;
revoke execute on function public.my_relations() from public,anon;
grant execute on function public.my_relations() to authenticated;
-- Keep the original leaderboard available to cached clients.
drop function public.friend_totals(timestamptz);
create function public.friend_totals(p_period text,p_zone text) returns table(user_id uuid,display_name text,total_ms bigint)
 language sql stable security definer set search_path='' as $$
 with bounds as (
 select (case p_period when 'week' then date_trunc('week',t+interval '1 day')-interval '1 day'
 when 'month' then date_trunc('month',t) else date_trunc('day',t) end) at time zone p_zone as since
 from (select now() at time zone p_zone as t) z)
 select p.id,p.display_name::text,coalesce(sum(s.duration_seconds),0)::bigint*1000
 from public.profiles p left join public.study_sessions s on s.user_id=p.id and s.started_at>=(select since from bounds) and s.started_at<=now()
 where p.id=auth.uid() or exists(select 1 from public.friendships f where f.status='accepted'
 and (f.requester_id,f.addressee_id) in ((auth.uid(),p.id),(p.id,auth.uid())))
 group by p.id,p.display_name order by 3 desc
$$;
revoke execute on function public.friend_totals(text,text) from public,anon;
grant execute on function public.friend_totals(text,text) to authenticated;
