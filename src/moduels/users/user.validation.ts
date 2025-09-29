import z, { email, strictObject } from "zod";
import { GenderType } from "../../DataBase/models/user.model";
import { Types } from "mongoose";

export enum FlagType {
  all = "all",
  current = "current",
}

export const signInSchema = {
  body: z
    .object({
      email: z.string().email().min(2).trim(),
      password: z
        .string()
        .regex(/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*()-+=]).{8,}$/),
    })
    .required(),
};

export const signUpSchema = {
  body: signInSchema.body
    .extend({
      userName: z.string().min(2).trim(),
      email: z.string().email().min(2).trim(),
      password: z
        .string()
        .regex(/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*()-+=]).{8,}$/),
      cPassword: z.string(),
      phone: z.string().min(2).trim(),
      age: z.number(),
      address: z.string(),
      gender: z.enum([GenderType.male, GenderType.female]),
      FullName: z.string(),
    })
    .superRefine((data, ctx) => {
      if (data.password !== data.cPassword) {
        ctx.addIssue({
          code: "custom",
          path: ["cPassword"],
          message: "password not Match",
        });
      }
    })
    .refine((data) => data.userName !== "Allah", {
      message: "Sorry this name is banned",
      path: ["userName"],
    }),
};


export const confirmEmailSchema = {
  body: z.object({ email: z.string().email().min(2).trim(), otp: z.string().min(6).regex(/^\d{6}$/).trim(), }).required(),
};

export const resetPasswordSchema = {
  body: confirmEmailSchema.body
    .extend({
      password: z
        .string()
        .regex(/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*()-+=]).{8,}$/),
      cPassword: z.string(),

    })
    .superRefine((data, ctx) => {
      if (data.password !== data.cPassword) {
        ctx.addIssue({
          code: "custom",
          path: ["cPassword"],
          message: "password not Match",
        });
      }
    })

};

export const logOutSchema = {
  body: z.strictObject({
    flag: z.enum(FlagType),
  }),
};



export const forgetPasswordSchema = {
  body: z.strictObject({
    email: z.email()
  }).required()

};



export const loginWithGmailSchema = {
  body: z
    .strictObject({
      idToken: z.string(),
    })
    .required(),
};

export const refreshTokenSchema = {
  headers: z.object({
    authorization: z.string().min(1, "authorization header required"),
  }),
};



export const frezzSchema = {
  params: z.object({
    userId: z.string().optional()
      .refine((value) => {
        if (!value) return true;
        return Types.ObjectId.isValid(value);
      }, {
        message: "userId must be a valid ObjectId",
        path: ["userId"]
      })
  })
};


export type signUpSchemaType = z.infer<typeof signUpSchema.body>;
export type confirmEmailSchemaType = z.infer<typeof confirmEmailSchema.body>;
export type logOutSchema = z.infer<typeof logOutSchema.body>;
export type loginWithGmailSchema = z.infer<typeof loginWithGmailSchema.body>;
export type resetPsswordSchemaType = z.infer<typeof resetPasswordSchema.body>;
export type refreshTokenSchemaType = z.infer<typeof refreshTokenSchema>;
export type forgetPasswordSchemaType = z.infer<typeof forgetPasswordSchema>;
export type frezzSchemaType = z.infer<typeof frezzSchema>;
