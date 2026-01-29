import { Schema, model, type HydratedDocument, type Model, Types } from "mongoose";

export interface IComment {
  post: Types.ObjectId; // какой пост
  user: Types.ObjectId; // автор комментария
  text: string;         // текст
  createdAt?: Date;
  updatedAt?: Date;
}

export type CommentDocument = HydratedDocument<IComment>;
export type CommentModel = Model<IComment>;

const commentSchema = new Schema<IComment, CommentModel>(
  {
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

// компактный JSON
commentSchema.set("toJSON", {
  transform(_doc, ret: Partial<IComment> & { __v?: number }) {
    delete ret.__v;
    return ret;
  },
});

const Comment = model<IComment, CommentModel>("Comment", commentSchema);
export default Comment;
