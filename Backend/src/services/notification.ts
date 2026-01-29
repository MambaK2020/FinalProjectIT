import mongoose from "mongoose";
import Notification from "@/models/notificationModel.js";
import Post from "@/models/postModel.js";
import Comment from "@/models/commentModel.js";

/**
 * Безопасно приводим строки ObjectId (Mongoose сам умеет строки, но пусть будет явное)
 */
function asId(id: string) {
  return new mongoose.Types.ObjectId(id);
}

/* ======================= LIKE ======================= */

/** Создать уведомление "like" (идемпотентно). Не уведомляем, если лайкнул сам себя. */
export async function notifyLike(opts: { actorId: string; postId: string }) {
  const { actorId, postId } = opts;
  const post = await Post.findById(postId).select("author").lean();
  if (!post) return; // пост не найден — нечего уведомлять
  if (String(post.author) === String(actorId)) return; // сам себя — не уведомляем

  try {
    await Notification.updateOne(
      { recipient: post.author, actor: asId(actorId), type: "like", post: asId(postId) },
      { $setOnInsert: { recipient: post.author, actor: asId(actorId), type: "like", post: asId(postId), isRead: false } },
      { upsert: true }
    ).exec();
  } catch (e) {
    // дубликаты из-за unique-индекса — норм, просто игнор
  }
}

/** Удалить уведомление "like" при unlike. */
export async function removeLikeNotification(opts: { actorId: string; postId: string }) {
  const { actorId, postId } = opts;
  await Notification.deleteOne({
    actor: asId(actorId),
    type: "like",
    post: asId(postId),
  }).exec();
}

/* ===================== COMMENT ====================== */

/** Создать уведомление "comment". Разрешаем много штук — по каждому комменту. */
export async function notifyComment(opts: { actorId: string; postId: string; commentId: string }) {
  const { actorId, postId, commentId } = opts;
  const post = await Post.findById(postId).select("author").lean();
  if (!post) return;
  if (String(post.author) === String(actorId)) return;

  await Notification.create({
    recipient: post.author,
    actor: asId(actorId),
    type: "comment",
    post: asId(postId),
    comment: asId(commentId),
    isRead: false,
  });
}

/** Удалить уведомление по конкретному комменту. */
export async function removeCommentNotification(opts: { commentId: string }) {
  const { commentId } = opts;
  await Notification.deleteOne({
    type: "comment",
    comment: asId(commentId),
  }).exec();
}

/* ====================== FOLLOW ====================== */

/** Создать/обновить уведомление "follow" (идемпотентно). */
export async function notifyFollow(opts: { actorId: string; targetUserId: string }) {
  const { actorId, targetUserId } = opts;
  if (String(actorId) === String(targetUserId)) return;

  try {
    await Notification.updateOne(
      { recipient: asId(targetUserId), actor: asId(actorId), type: "follow" },
      { $setOnInsert: { recipient: asId(targetUserId), actor: asId(actorId), type: "follow", isRead: false } },
      { upsert: true }
    ).exec();
  } catch {
    // дубликаты игнорим
  }
}

/** Удалить уведомление "follow" при отписке. */
export async function removeFollowNotification(opts: { actorId: string; targetUserId: string }) {
  const { actorId, targetUserId } = opts;
  await Notification.deleteOne({
    recipient: asId(targetUserId),
    actor: asId(actorId),
    type: "follow",
  }).exec();
}

/* ===================== MESSAGE ====================== */

/** Создать уведомление "message" на входящее сообщение. */
export async function notifyMessage(opts: { actorId: string; targetUserId: string; messageId: string }) {
  const { actorId, targetUserId, messageId } = opts;
  if (String(actorId) === String(targetUserId)) return;

  await Notification.create({
    recipient: asId(targetUserId),
    actor: asId(actorId),
    type: "message",
    message: asId(messageId),
    isRead: false,
  });
}

//SYSTEM 

// Произвольное системное уведомление (на будущее). 
export async function notifySystem(opts: { recipientId: string; text: string }) {
  const { recipientId, text } = opts;
  await Notification.create({
    recipient: asId(recipientId),
    type: "system",
    text,
    isRead: false,
  });
}
