export type DragStart = { minDistance?: number; activateAfterLongPress?: number };

export function dragStart(): DragStart {
  return { activateAfterLongPress: 250 };
}

export function holdScrollWhile(_dragging: () => boolean): () => void {
  return () => undefined;
}
