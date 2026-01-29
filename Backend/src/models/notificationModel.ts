import { Schema, model, type HydratedDocument, type Model, Types } from "mongoose";

export type NotificationType = "like" | "comment" | "follow" | "message" | "system";

export interface INotification {
  recipient: Types.ObjectId;            // кому адресовано
  actor?: Types.ObjectId | null;        // кто инициатор (лайк/коммент/фоллоу/сообщение) — может быть null для system
  type: NotificationType;
  post?: Types.ObjectId | null;         // для like/comment
  comment?: Types.ObjectId | null;      // для comment
  message?: Types.ObjectId | null;      // для message
  text?: string;                        // для system (или произвольный текст)
  isRead: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type NotificationDocument = HydratedDocument<INotification>;
export type NotificationModel = Model<INotification>;

const notificationSchema = new Schema<INotification, NotificationModel>(
  {
    recipient: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actor:     { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    type:      { type: String, enum: ["like", "comment", "follow", "message", "system"], required: true, index: true },
    post:      { type: Schema.Types.ObjectId, ref: "Post", default: null },
    comment:   { type: Schema.Types.ObjectId, ref: "Comment", default: null },
    message:   { type: Schema.Types.ObjectId, ref: "Message", default: null },
    text:      { type: String, default: "" },
    isRead:    { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// основной индекс для ленты
notificationSchema.index({ recipient: 1, createdAt: -1 });

// уникальность follow: один актор -> одна запись на получателя
notificationSchema.index(
  { recipient: 1, actor: 1, type: 1 },
  { unique: true, partialFilterExpression: { type: "follow" } }
);

// уникальность like на конкретный пост
notificationSchema.index(
  { recipient: 1, actor: 1, type: 1, post: 1 },
  { unique: true, partialFilterExpression: { type: "like", post: { $exists: true } } }
);

// comment/прочее — допускаем множественные, но ускоряем выборку
notificationSchema.index({ recipient: 1, type: 1, post: 1, createdAt: -1 });

notificationSchema.set("toJSON", {
  transform(_doc, ret: Partial<INotification> & { __v?: number }) {
    delete ret.__v;
    return ret;
  },
});

const Notification = model<INotification, NotificationModel>("Notification", notificationSchema);
export default Notification;
