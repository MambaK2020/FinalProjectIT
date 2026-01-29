import { Schema, model, type HydratedDocument, type Model } from "mongoose";
import bcrypt from "bcrypt";

export interface IUser {
  name: string;        // username (уникальный)
  email: string;       // уникальный
  password: string;    // хеш, по умолчанию не выбираем
  fullName?: string;
  avatar?: string;
  bio?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IUserMethods {
  comparePassword(candidate: string): Promise<boolean>;
}

export type UserDocument = HydratedDocument<IUser, IUserMethods>;
export type UserModel = Model<IUser, {}, IUserMethods>;

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    name: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 32, index: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/i,
      index: true,
    },
    password: { type: String, required: true, minlength: 6, select: false },
    fullName: { type: String, trim: true, maxlength: 64 }, // НЕ required
    avatar: { type: String, default: "" },
    bio: { type: String, default: "", maxlength: 280 },
  },
  { timestamps: true }
);

// хеш пароля только если он менялся
userSchema.pre("save", async function (next) {
  const doc = this as UserDocument;
  if (!doc.isModified("password")) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    doc.password = await bcrypt.hash(doc.password, salt);
    next();
  } catch (e) {
    next(e as Error);
  }
});

// метод сравнения пароля
userSchema.method("comparePassword", function (this: UserDocument, candidate: string) {
  return bcrypt.compare(candidate, this.password);
});

// безопасный JSON: убираем пароль и __v
userSchema.set("toJSON", {
  transform(_doc, ret: Partial<IUser> & { _id?: unknown; __v?: number }) {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

const User = model<IUser, UserModel>("User", userSchema);
export default User;
