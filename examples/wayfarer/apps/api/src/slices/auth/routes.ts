import { oc } from "@orpc/contract";
import {
  AuthResponseSchema,
  LoginInputSchema,
  RegisterInputSchema,
  UserSchema,
} from "./schemas.js";

export const authContract = {
  register: oc
    .route({
      method: "POST",
      path: "/auth/register",
      summary: "Register a new user",
      tags: ["Auth"],
    })
    .input(RegisterInputSchema)
    .output(AuthResponseSchema)
    .errors({
      CONFLICT: { status: 409, message: "Email already registered" },
    }),

  login: oc
    .route({
      method: "POST",
      path: "/auth/login",
      summary: "Sign in with email and password",
      tags: ["Auth"],
    })
    .input(LoginInputSchema)
    .output(AuthResponseSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Invalid email or password" },
    }),

  me: oc
    .route({
      method: "GET",
      path: "/auth/me",
      summary: "Get current authenticated user",
      tags: ["Auth"],
    })
    .output(UserSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
    }),
};
