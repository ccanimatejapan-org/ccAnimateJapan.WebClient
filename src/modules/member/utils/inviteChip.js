// 會員卡右上角的邀請碼：依 GET /api/member/invite 的回應決定顯示什麼。
export function getInviteChip(invite) {
  if (invite?.enabled !== true) return null;
  if (invite.needsProfile === true) return { kind: 'needsProfile' };
  const code = String(invite.inviteCode || '');
  return code ? { kind: 'code', code } : null;
}
