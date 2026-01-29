import { Schema, model, type HydratedDocument, type Model, Types } from "mongoose";

export interface ILike {
  user: Types.ObjectId; // кто лайкнул
  post: Types.ObjectId; // какой пост
  createdAt?: Date;
  updatedAt?: Date;
}

export type LikeDocument = HydratedDocument<ILike>;
export type LikeModel = Model<ILike>;

const likeSchema = new Schema<ILike, LikeModel>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true, index: true },
  },
  { timestamps: true }
);

// один пользователь не может лайкнуть один и тот же пост дважды
likeSchema.index({ user: 1, post: 1 }, { unique: true });

// компактный JSON
likeSchema.set("toJSON", {
  transform(_doc, ret: Partial<ILike> & { __v?: number }) {
    delete ret.__v;
    return ret;
  },
});

const Like = model<ILike, LikeModel>("Like", likeSchema);
export default Like;