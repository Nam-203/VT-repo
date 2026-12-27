const CALL_END_REASON_LABELS: Record<string, string> = {
  ended_by_participant: 'Cuộc gọi đã được kết thúc',
  missed: 'Không có phản hồi (cuộc gọi nhỡ)',
  ring_timeout: 'Không có phản hồi (cuộc gọi nhỡ)',
  empty_room: 'Tất cả mọi người đã rời phòng gọi',
  room_finished: 'Phòng gọi đã đóng',
  rejected: 'Cuộc gọi đã bị từ chối',
};

export function formatCallEndReason(reason?: string): string {
  if (!reason) {
    return 'Phiên gọi đã đóng';
  }
  return CALL_END_REASON_LABELS[reason] ?? 'Phiên gọi đã đóng';
}
