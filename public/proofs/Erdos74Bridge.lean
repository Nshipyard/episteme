import Std

/-
Conditional reduction for Erdős #74. Take Graph to be the type of graphs
of infinite chromatic number and cost G n to be the maximum minimum
deletions to bipartiteness among n-vertex subgraphs. For a natural cost d,
d ≤ √n is equivalent to d*d ≤ n. The graph-theoretic disproof is an input.
-/
theorem erdos74Bridge {Graph : Type u} (cost : Graph → Nat → Nat)
    (noSqrtGraph : ¬ ∃ G, ∀ n, cost G n * cost G n ≤ n) :
    ¬ ∀ f : Nat → Nat, (∀ k, ∃ N, ∀ n, N ≤ n → k ≤ f n) →
      ∃ G, ∀ n, cost G n ≤ f n := by
  intro allBounds
  have grows : ∀ k, ∃ N, ∀ n, N ≤ n → k ≤ Nat.sqrt n := by
    intro k
    refine ⟨k * k, ?_⟩
    intro n hn
    apply Nat.le_of_not_lt
    intro h
    have b := Nat.mul_le_mul (Nat.succ_le_of_lt h) (Nat.succ_le_of_lt h)
    exact Nat.not_lt_of_ge (Nat.le_trans b hn) (Nat.lt_succ_sqrt n)
  obtain ⟨G, bound⟩ := allBounds Nat.sqrt grows
  exact noSqrtGraph ⟨G, fun n =>
    Nat.le_trans (Nat.mul_le_mul (bound n) (bound n)) (Nat.sqrt_le n)⟩

#print axioms erdos74Bridge
