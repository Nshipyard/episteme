open Filter
theorem original74 : ¬ ∀ f : ℕ → ℕ, Tendsto f atTop atTop →
    (∃ (V : Type u) (G : SimpleGraph V), G.chromaticNumber = ⊤ ∧
    ∀ n, G.maxSubgraphEdgeDistToBipartite n ≤ f n) := by
  intro allBounds
  have grows : Tendsto Nat.sqrt atTop atTop := by
    refine tendsto_atTop.2 fun k => ?_
    filter_upwards [eventually_ge_atTop (k*k)] with n hn
    exact Nat.le_sqrt.mpr hn
  obtain ⟨V,G,hχ,h⟩ := allBounds Nat.sqrt grows
  apply OMA.disproof.{u}
  refine ⟨V,G,hχ, fun n => ?_⟩
  apply Real.le_sqrt (by positivity) (by positivity) |>.2
  rw [sq]
  exact_mod_cast (Nat.mul_le_mul (h n) (h n)).trans (Nat.sqrt_le n)
#print axioms original74
