-- Only the server (service role) should count failed pushes; the public could otherwise switch off someone's notifications
revoke execute on function public.increment_push_fail(text, integer) from anon, authenticated, public;
alter function public.increment_push_fail(text, integer) set search_path = public;
