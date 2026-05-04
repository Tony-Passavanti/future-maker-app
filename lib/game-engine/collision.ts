import type {
  ColliderComponent,
  GameEntity,
  RuntimeEntityState,
  TransformComponent,
  Vector2,
} from "./types";

export type Bounds = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export const getEntityBounds = (
  runtimeEntity: RuntimeEntityState,
  entity: GameEntity,
): Bounds => {
  const transform = entity.components.transform;
  const collider = entity.components.collider;

  if (!transform || !collider) {
    return boundsFromCenter(
      runtimeEntity.position,
      runtimeEntity.size.width,
      runtimeEntity.size.height,
    );
  }

  return getColliderBounds(runtimeEntity.position, transform, collider);
};

export const boundsOverlap = (first: Bounds, second: Bounds): boolean =>
  first.left < second.right &&
  first.right > second.left &&
  first.top < second.bottom &&
  first.bottom > second.top;

const getColliderBounds = (
  runtimePosition: Vector2,
  transform: TransformComponent,
  collider: ColliderComponent,
): Bounds => {
  const center = {
    x: runtimePosition.x + transform.size.width / 2 + collider.offset.x,
    y: runtimePosition.y + transform.size.height / 2 + collider.offset.y,
  };

  if (collider.shape === "circle") {
    const radius =
      collider.radius ??
      Math.min(transform.size.width, transform.size.height) / 2;

    return boundsFromCenter(center, radius * 2, radius * 2);
  }

  const size = collider.size ?? transform.size;

  return boundsFromTopLeft(
    {
      x: runtimePosition.x + collider.offset.x,
      y: runtimePosition.y + collider.offset.y,
    },
    size.width,
    size.height,
  );
};

const boundsFromTopLeft = (
  topLeft: Vector2,
  width: number,
  height: number,
): Bounds => ({
  left: topLeft.x,
  top: topLeft.y,
  right: topLeft.x + width,
  bottom: topLeft.y + height,
});

const boundsFromCenter = (
  center: Vector2,
  width: number,
  height: number,
): Bounds => ({
  left: center.x - width / 2,
  top: center.y - height / 2,
  right: center.x + width / 2,
  bottom: center.y + height / 2,
});
