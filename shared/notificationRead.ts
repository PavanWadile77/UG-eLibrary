export async function markThenHideNotification(
  notificationId: string,
  markRead: () => Promise<void>,
  hide: (notificationId: string) => void,
  onError: (error: unknown) => void,
): Promise<boolean> {
  try {
    await markRead();
  } catch (error) {
    onError(error);
    return false;
  }
  hide(notificationId);
  return true;
}
