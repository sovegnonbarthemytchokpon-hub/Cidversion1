/*
 * Supabase notification repository.
 *
 * Notifications are private rows addressed to auth.uid(). The browser never
 * fabricates notifications and never writes a recipient id; database
 * triggers/RPCs own creation and RLS owns access.
 */
(function initCidNotificationRepository() {
  'use strict';

  async function getBridgeAndUser() {
    const bridge = await window.cidSupabaseReady;
    if (!bridge?.client) throw new Error('Supabase est indisponible.');
    const user = await bridge.getUser();
    if (!user) throw new Error('Connexion requise.');
    return { bridge, user };
  }

  function normalize(row) {
    return {
      id: row.id,
      type: String(row.type || 'INFO').toUpperCase(),
      title: String(row.title || ''),
      message: String(row.message || ''),
      actor_id: row.actor_id || null,
      conversation_id: row.conversation_id || null,
      post_id: row.post_id || null,
      comment_id: row.comment_id || null,
      is_read: Boolean(row.is_read),
      read_at: row.read_at || null,
      created_at: row.created_at
    };
  }

  /*
   * Global network policy: the list is read from localStorage first. The
   * database is only queried when the user opens the notification centre
   * (`live: true`, set by the click handler) or when this device has never
   * stored the account's list.
   */
  const INTENT_SCOPE = 'notifications';

  function policy() {
    return window.cidNetworkPolicy?.social || null;
  }

  async function list({ live = false } = {}) {
    const { bridge, user } = await getBridgeAndUser();
    const fetcher = async () => {
      const { data, error } = await bridge.client
        .from('notifications')
        .select('id,user_id,actor_id,conversation_id,type,title,message,post_id,comment_id,is_read,read_at,created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (Array.isArray(data) ? data : []).map(normalize);
    };
    if (!policy()) return fetcher();
    if (live) window.cidNetworkPolicy.markIntent(INTENT_SCOPE);
    const rows = await policy().read({
      store: 'notifications',
      key: 'list',
      identity: user.id,
      intent: INTENT_SCOPE,
      fetcher
    });
    return Array.isArray(rows) ? rows : [];
  }

  // Keeps the stored list in line with a local read-state change.
  async function patchStored(update) {
    try {
      const bridge = await window.cidSupabaseReady;
      const session = await bridge?.getSession?.();
      const userId = session?.user?.id;
      const entry = userId ? policy()?.peek?.('notifications', 'list', userId) : null;
      if (!entry || !Array.isArray(entry.value)) return;
      policy().put('notifications', 'list', userId, entry.value.map(update));
    } catch (_) {}
  }

  async function markRead(id) {
    const { bridge, user } = await getBridgeAndUser();
    const { error } = await bridge.client
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) throw error;
    const readAt = new Date().toISOString();
    await patchStored((row) => (row.id === id ? { ...row, is_read: true, read_at: row.read_at || readAt } : row));
  }

  async function markAllRead() {
    const { bridge, user } = await getBridgeAndUser();
    const { error } = await bridge.client
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .eq('is_read', false);
    if (error) throw error;
    const readAt = new Date().toISOString();
    await patchStored((row) => ({ ...row, is_read: true, read_at: row.read_at || readAt }));
  }

  async function isAdminRecipient() {
    try {
      const { bridge, user } = await getBridgeAndUser();
      const fetcher = async () => {
        const { data, error } = await bridge.client
          .from('notification_admins')
          .select('user_id')
          .eq('user_id', user.id)
          .maybeSingle();
        if (error) throw error;
        return Boolean(data?.user_id);
      };
      // Role setting: stored for the current 16:00 UTC cycle.
      const value = policy()
        ? await policy().read({
          store: 'notification-admin',
          key: 'role',
          identity: user.id,
          cycleBound: true,
          fetcher
        })
        : await fetcher();
      return value === true;
    } catch (_) {
      return false;
    }
  }

  /*
   * No realtime channel (global network policy): new notifications are
   * fetched when the user opens the notification centre. Kept as a no-op
   * for existing callers.
   */
  async function subscribe(callback) {
    void callback;
    return () => {};
  }

  window.cidNotificationRepository = Object.freeze({
    list,
    markRead,
    markAllRead,
    isAdminRecipient,
    subscribe
  });
})();
