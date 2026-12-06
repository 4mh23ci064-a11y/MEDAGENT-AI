"""
Secure Server-Side Administrator Provisioning CLI for MediAgent AI.

Usage:
  Promote an existing user to admin:
    python -m backend.create_admin --promote admin@example.com

  Create a new admin account interactively or via CLI flags:
    python -m backend.create_admin --email admin@example.com --name "Site Admin" --password "StrongPassword!1"
"""
import argparse
import getpass
import sys

from .app.services.auth_service import auth_service


def main():
    parser = argparse.ArgumentParser(description="Create or promote a MediAgent AI administrator.")
    parser.add_argument("--promote", type=str, help="Existing user email to promote to admin")
    parser.add_argument("--email", type=str, help="Email for new admin account")
    parser.add_argument("--name", type=str, default="Administrator", help="Full name for new admin account")
    parser.add_argument("--password", type=str, help="Password (if omitted, prompts securely)")
    args = parser.parse_args()

    if args.promote:
        ok = auth_service.set_user_role(args.promote, "admin")
        if ok:
            print(f"[OK] User '{args.promote}' promoted to admin.")
            sys.exit(0)
        print(f"[ERROR] No user found with email '{args.promote}'.")
        sys.exit(1)

    if args.email:
        pwd = args.password or getpass.getpass("Enter strong admin password: ")
        user, err = auth_service.register_user(
            full_name=args.name,
            email=args.email,
            password=pwd,
            confirm_password=pwd,
            terms_accepted=True,
        )
        if err:
            print(f"[ERROR] {err}")
            sys.exit(1)
        auth_service.set_user_role(args.email, "admin")
        print(f"[OK] Admin user '{args.email}' created and granted admin role.")
        sys.exit(0)

    parser.print_help()
    sys.exit(1)


if __name__ == "__main__":
    main()
