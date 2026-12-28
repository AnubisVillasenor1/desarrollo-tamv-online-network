"""Deterministic binary logistic regression (batch gradient descent)."""

from dataclasses import dataclass
from math import exp
from typing import Sequence

Vector = Sequence[float]


def _sigmoid(z: float) -> float:
    if z >= 0:
        return 1.0 / (1.0 + exp(-z))
    ez = exp(z)
    return ez / (1.0 + ez)


@dataclass(frozen=True)
class LogisticModel:
    weights: tuple[float, ...]
    bias: float
    feature_count: int
    threshold: float = 0.5

    def predict_proba_one(self, row: Vector) -> float:
        if len(row) != self.feature_count:
            raise ValueError("feature_count no coincide")
        z = self.bias + sum(w * float(x) for w, x in zip(self.weights, row))
        return _sigmoid(z)

    def predict(self, rows: Sequence[Vector]) -> list[int]:
        return [int(self.predict_proba_one(row) >= self.threshold) for row in rows]


class NativeMLEngine:
    """Binary logistic regression trained with batch gradient descent."""

    def fit(
        self,
        X: Sequence[Vector],
        y: Sequence[int],
        *,
        learning_rate: float = 0.1,
        epochs: int = 500,
        threshold: float = 0.5,
    ) -> LogisticModel:
        if not X or len(X) != len(y):
            raise ValueError("X e y deben ser no vacíos y tener igual longitud")
        if type(epochs) is not int or epochs < 1 or learning_rate <= 0:
            raise ValueError("epochs y learning_rate inválidos")
        n_features = len(X[0])
        if n_features < 1 or any(len(row) != n_features for row in X):
            raise ValueError("X debe ser matriz rectangular no vacía")
        if any(label not in (0, 1) for label in y):
            raise ValueError("solo se admiten etiquetas 0/1")
        weights, bias = [0.0] * n_features, 0.0
        n = len(X)
        for _ in range(epochs):
            grad_w, grad_b = [0.0] * n_features, 0.0
            for row, label in zip(X, y):
                z = bias + sum(w * float(x) for w, x in zip(weights, row))
                error = _sigmoid(z) - int(label)
                for j, x in enumerate(row):
                    grad_w[j] += error * float(x)
                grad_b += error
            weights = [w - learning_rate * g / n for w, g in zip(weights, grad_w)]
            bias -= learning_rate * grad_b / n
        return LogisticModel(tuple(weights), bias, n_features, threshold)
