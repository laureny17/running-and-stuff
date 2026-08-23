-- creates the application profile row the moment a supabase auth user is created, so the
-- profile always exists by the time the frontend's first authenticated request arrives.
-- security definer is required because the trigger fires as supabase's restricted auth
-- admin role, which has no insert privilege on public.profiles.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(
      coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)),
      20
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
