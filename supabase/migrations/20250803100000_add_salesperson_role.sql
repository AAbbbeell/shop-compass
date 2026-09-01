-- Add salesperson role to profiles check constraint
ALTER TABLE public.profiles
DROP CONSTRAINT profiles_role_check;

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_role_check CHECK (role IN ('admin', 'staff', 'salesperson'));
1234