/**
 * @fileoverview API client helpers for society group chat and direct admin messaging.
 * Wraps the `/chat/groups/*` and `/chat/direct/*` endpoints for listing conversations,
 * sending/deleting/reacting to messages, managing group membership, and pinning notices.
 */

import api from "./api";

/** Fetches all chat groups visible to the current user in the active society. */
export const getGroups = () => api.get("/chat/groups");

/** Creates a new society chat group. */
export const createGroup = (payload) => api.post("/chat/groups", payload);

/** Updates mutable metadata (such as name, description, or settings) on a group. */
export const updateGroup = (groupId, payload) => api.patch(`/chat/groups/${groupId}`, payload);

/** Permanently deletes a chat group by ID. */
export const deleteGroup = (groupId) => api.delete(`/chat/groups/${groupId}`);

/** Fetches the message history for a specific group. */
export const getGroupMessages = (groupId) => api.get(`/chat/groups/${groupId}/messages`);

/** Posts a text message to a group, optionally referencing another message via `replyTo`. */
export const sendGroupMessage = (groupId, text, replyTo) => api.post(`/chat/groups/${groupId}/messages`, { text, replyTo });

/** Fetches detailed group metadata including member roster and roles. */
export const getGroupInfo = (groupId) => api.get(`/chat/groups/${groupId}/info`);

/** Adds one or more member user IDs to a chat group. */
export const addGroupMembers = (groupId, memberIds) => api.post(`/chat/groups/${groupId}/members`, { memberIds });

/** Removes one or more member user IDs from a chat group. */
export const removeGroupMembers = (groupId, memberIds) => api.post(`/chat/groups/${groupId}/members/remove`, { memberIds });

/** Removes the currently signed-in user from the specified chat group. */
export const leaveGroup = (groupId) => api.post(`/chat/groups/${groupId}/leave`);

/** Deletes a message inside a group chat. */
export const deleteGroupMessage = (groupId, messageId) => api.delete(`/chat/groups/${groupId}/messages/${messageId}`);

/** Toggles or sets an emoji reaction on a group message. */
export const reactGroupMessage = (groupId, messageId, emoji) => api.post(`/chat/groups/${groupId}/messages/${messageId}/react`, { emoji });

/** Pins (or updates the pinned) message for a group chat. */
export const pinGroupMessage = (groupId, messageId) => api.post(`/chat/groups/${groupId}/pin`, { messageId });

/** Fetches the currently pinned message for a group chat, if any. */
export const getPinnedMessage = (groupId) => api.get(`/chat/groups/${groupId}/pinned`);

/** Fetches society admins available for direct messaging. */
export const getAdmins = () => api.get("/chat/direct/admins");

/** Lists the current user's existing direct-message conversations. */
export const getDirectChats = () => api.get("/chat/direct/list");

/** Fetches direct message history between the current user and `userId`. */
export const getDirectMessages = (userId) => api.get(`/chat/direct/${userId}/messages`);

/** Sends a direct message to `receiverId`, optionally referencing a message via `replyTo`. */
export const sendDirectMessage = (receiverId, text, replyTo) => api.post("/chat/direct/messages", { receiverId, text, replyTo });

/** Deletes a direct message by its ID. */
export const deleteDirectMessage = (messageId) => api.delete(`/chat/direct/messages/${messageId}`);

/** Toggles or sets an emoji reaction on a direct message. */
export const reactDirectMessage = (messageId, emoji) => api.post(`/chat/direct/messages/${messageId}/react`, { emoji });

/**
 * Extracts a displayable error message from either nested `{ error: { message } }`
 * or flat `{ message }` backend error envelopes, falling back to `fallback`.
 */
export function extractApiError(error, fallback) {
  return error?.response?.data?.error?.message || error?.response?.data?.message || fallback;
}
