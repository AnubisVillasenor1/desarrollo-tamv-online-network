"""Bounded in-memory store for the immediate memory layer."""

from collections import deque
from dataclasses import dataclass
from typing import Generic, TypeVar

T = TypeVar("T")


@dataclass(frozen=True)
class MemoryItem(Generic[T]):
    sequence: int
    value: T


class BoundedMemory(Generic[T]):
    def __init__(self, capacity: int = 42):
        if type(capacity) is not int or capacity < 1:
            raise ValueError("capacity debe ser entero >= 1")
        self._items: deque[MemoryItem[T]] = deque(maxlen=capacity)
        self._sequence = 0

    def append(self, value: T) -> MemoryItem[T]:
        self._sequence += 1
        item = MemoryItem(self._sequence, value)
        self._items.append(item)
        return item

    def snapshot(self) -> tuple[MemoryItem[T], ...]:
        return tuple(self._items)

    def clear(self) -> None:
        self._items.clear()

    def __len__(self) -> int:
        return len(self._items)
