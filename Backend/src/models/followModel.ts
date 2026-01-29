import mongoose from "mongoose";

const { Schema, model } = mongoose;

/**
 * follower  — кто подписывается (Я)
 * following — на кого подписан
 */
const followSchema = new Schema(
  {
    follower:  { type: Schema.Types.ObjectId, ref: "User", required: true },
    following: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

//Запрещаем дубликаты одной и той же пары
followSchema.index({ follower: 1, following: 1 }, { unique: true });

const Follow = model("Follow", followSchema);
export default Follow;
