// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { Suspense } from "react";
import { AuthForm } from "@/features/auth/auth-form";

export default function SignupPage() {
  return (
    <Suspense>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
