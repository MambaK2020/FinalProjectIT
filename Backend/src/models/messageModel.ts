import { Schema, model, type HydratedDocument, type Model, Types } from "mongoose";

export interface IMessage {
  sender: Types.ObjectId;   // кто отправил
  receiver: Types.ObjectId; // кому
  text: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type MessageDocument = HydratedDocument<IMessage>;
export type MessageModel = Model<IMessage>;

const messageSchema = new Schema<IMessage, MessageModel>(
  {
    sender:   { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    receiver: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    text:     { type: String, required: true, trim: true, maxlength: 5000 },
  },
  { timestamps: true }
);

// ускоряем выборку истории
messageSchema.index({ sender: 1, receiver: 1, createdAt: 1 });
messageSchema.index({ receiver: 1, sender: 1, createdAt: 1 });

messageSchema.set("toJSON", {
  transform(_doc, ret: Partial<IMessage> & { __v?: number }) {
    delete ret.__v;
    return ret;
  },
});

const Message = model<IMessage, MessageModel>("Message", messageSchema);
export default Message;
