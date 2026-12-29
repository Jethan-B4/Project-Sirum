export function drawerWidth(available: number, saved?: number) {
  const maximum = Math.max(1, available - 28);
  const preferred = saved && Number.isFinite(saved) ? saved : Math.min(320, available * 0.78);
  return Math.min(maximum, Math.max(228, preferred));
}

export function drawerDestination(open: boolean, width: number, dx: number, vx: number) {
  const direction = open ? -1 : 1;
  const travel = direction * dx;
  const commit = travel > width / 3 || (travel > 18 && direction * vx > 0.5);
  return commit ? !open : open;
}
