// import { useEffect, useMemo, useState } from "react";
// import { Link, useLocation } from "react-router-dom";
// import { isAxiosError } from "axios";
// import { api } from "@/api/client";
// import { avatarFallback } from "@/constants/fallback";

// type NotificationType = "like" | "comment" | "follow" | "message" | "system";
// type MiniUser = { _id: string; name?: string; avatar?: string };
// type NotificationDTO = {
//   _id: string;
//   type: NotificationType;
//   isRead?: boolean;
//   actor?: MiniUser;
//   post?: string;
//   message?: string;
//   createdAt?: string;
// };

// function fromNow(iso?: string) {
//   if (!iso) return "";
//   const d = new Date(iso).getTime();
//   const s = Math.max(1, Math.floor((Date.now() - d) / 1000));
//   if (s < 60) return `${s}s`;
//   const m = Math.floor(s / 60);
//   if (m < 60) return `${m}m`;
//   const h = Math.floor(m / 60);
//   if (h < 24) return `${h}h`;
//   const dd = Math.floor(h / 24);
//   if (dd < 30) return `${dd}d`;
//   const mo = Math.floor(dd / 30);
//   if (mo < 12) return `${mo}mo`;
//   const y = Math.floor(mo / 12);
//   return `${y}y`;
// }
// function textFor(n: NotificationDTO) {
//   const who = n.actor?.name || "Someone";
//   switch (n.type) {
//     case "like": return `${who} liked your post`;
//     case "comment": return `${who} commented on your post`;
//     case "follow": return `${who} started following you`;
//     case "message": return `${who} sent you a message`;
//     default: return "Notification";
//   }
// }
// function linkFor(n: NotificationDTO): string | undefined {
//   switch (n.type) {
//     case "like":
//     case "comment":
//       return n.post ? `/post/${n.post}` : undefined;
//     case "follow":
//       return n.actor?._id ? `/user/${n.actor._id}` : undefined;
//     case "message":
//       return n.actor?._id ? `/messages?to=${n.actor._id}` : undefined;
//     default:
//       return undefined;
//   }
// }

// export default function NotificationsPanel() {
//   const location = useLocation();
//   const [items, setItems] = useState<NotificationDTO[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [onlyUnread, setOnlyUnread] = useState(false);
//   const unreadCount = useMemo(
//     () => items.reduce((a, n) => a + (n.isRead ? 0 : 1), 0),
//     [items]
//   );

//   useEffect(() => {
//     (async () => {
//       try {
//         setLoading(true);
//         const { data } = await api.get<{ items?: NotificationDTO[]; hasMore?: boolean }>(
//           "/api/notifications",
//           { params: { page: 1, limit: 30, onlyUnread } }
//         );
//         setItems(data.items ?? []);
//       } finally {
//         setLoading(false);
//       }
//     })();
//   }, [onlyUnread]);

//   async function markRead(id: string) {
//     setItems(prev => prev.map(n => (n._id === id ? { ...n, isRead: true } : n)));
//     try {
//       await api.patch(`/api/notifications/${id}/read`);
//     } catch {
//       setItems(prev => prev.map(n => (n._id === id ? { ...n, isRead: false } : n)));
//     }
//   }

//   if (loading) return <div style={{ padding: 12 }}>Loading…</div>;

//   return (
//     <div style={{ display: "grid", gap: 8 }}>
//       <label style={{ display: "inline-flex", gap: 6, alignItems: "center", padding: "0 8px" }}>
//         <input
//           type="checkbox"
//           checked={onlyUnread}
//           onChange={(e) => setOnlyUnread(e.target.checked)}
//         />
//         <span>Only unread ({unreadCount})</span>
//       </label>

//       {items.length === 0 && (
//         <div style={{ padding: 12, color: "#777" }}>No notifications</div>
//       )}

//       <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
//         {items.map((n) => {
//           const href = linkFor(n);
//           const content = (
//             <div style={{ display: "grid", gridTemplateColumns: "40px 1fr", gap: 10, alignItems: "center" }}>
//               <img
//                 src={n.actor?.avatar || avatarFallback}
//                 alt={n.actor?.name || "user"}
//                 style={{ width: 40, height: 40, borderRadius: 999, objectFit: "cover", border: "1px solid #e5e5e5" }}
//                 onError={(e) => { (e.currentTarget as HTMLImageElement).src = avatarFallback; }}
//               />
//               <div>
//                 <div style={{ fontSize: 14 }}>
//                   <strong>{n.actor?.name || "Someone"}</strong>{" "}
//                   <span>{textFor(n)}</span>
//                 </div>
//                 <div style={{ fontSize: 12, color: "#777" }}>{fromNow(n.createdAt)}</div>
//               </div>
//             </div>
//           );

//           return (
//             <li key={n._id} style={{ border: "1px solid #eee", borderRadius: 10, overflow: "hidden" }}>
//               <div
//                 style={{
//                   background: n.isRead ? "#fff" : "#f3f7ff",
//                   padding: 10,
//                   display: "flex",
//                   alignItems: "center",
//                   justifyContent: "space-between",
//                   gap: 8,
//                 }}
//               >
//                 {href ? (
//                   <Link
//                     to={href}
//                     onClick={() => markRead(n._id)}
//                     state={href.startsWith("/post/") ? { backgroundLocation: location } : undefined}
//                     style={{ textDecoration: "none", color: "inherit", flex: 1 }}
//                   >
//                     {content}
//                   </Link>
//                 ) : (
//                   <div onClick={() => markRead(n._id)} style={{ flex: 1, cursor: "pointer" }}>
//                     {content}
//                   </div>
//                 )}

//                 {!n.isRead && (
//                   <button
//                     onClick={() => markRead(n._id)}
//                     style={{ border: "1px solid #ddd", background: "#f7f7f7", borderRadius: 8, padding: "6px 8px" }}
//                   >
//                     Read
//                   </button>
//                 )}
//               </div>
//             </li>
//           );
//         })}
//       </ul>
//     </div>
//   );
// }
