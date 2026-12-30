-- Legacy clients omit ended_at. Validate new writes without rewriting history.
alter table public.study_sessions add constraint valid_session_interval check
 (ended_at is null or (ended_at>=started_at and duration_seconds<=ceil(extract(epoch from ended_at-started_at))+2)) not valid;
alter policy "Manage own presence" on public.study_presence to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
alter policy "Users can send friend requests" on public.friendships to authenticated with check ((select auth.uid())=requester_id and status='pending');
alter policy "Users can view their friendships" on public.friendships to authenticated using ((select auth.uid()) in (requester_id,addressee_id));
alter policy "Recipients can respond to requests" on public.friendships to authenticated using ((select auth.uid())=addressee_id and status='pending') with check ((select auth.uid())=addressee_id and status in ('accepted','rejected'));
alter policy study_planner_insert_own on public.study_planner to authenticated with check ((select auth.uid())=user_id);
alter policy study_planner_select_own on public.study_planner to authenticated using ((select auth.uid())=user_id);
alter policy study_planner_update_own on public.study_planner to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
