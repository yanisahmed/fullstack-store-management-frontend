'use client';

// Any component that reads, deletes or marks notifications can ping this event so the
// sidebar's unread badge refetches without a full page reload.
const EVENT = 'notifications:changed';

export const notifyUnreadChanged = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
};

export const onUnreadChange = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
