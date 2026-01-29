import { Schema, model, type HydratedDocument, type Model, Types } from "mongoose";

export interface IPost {
  author: Types.ObjectId;
  image: string;
  description?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type PostDocument = HydratedDocument<IPost>;
export type PostModel = Model<IPost>;

const postSchema = new Schema<IPost, PostModel>(
  {
    author: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    image: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

// чуть компактнее JSON
postSchema.set("toJSON", {
  transform(_doc, ret: Partial<IPost> & { __v?: number }) {
    delete ret.__v;
    return ret;
  },
});

const Post = model<IPost, PostModel>("Post", postSchema);
export default Post;
