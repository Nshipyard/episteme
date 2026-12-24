// Public reports predating member IDs. Never infer ownership from a claimed name.
const owners = new Map([
  ["be9842d7-8904-4bdd-b0e4-655669a8f25d", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["538242bd-2626-479c-8128-d842594b6f22", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["680710d4-a77b-40e8-bc84-4af0d26922ea", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["0a80a08e15022c7d4d1a1161831c1a2f5701f8fc93a44ab6059f5fcd34cc99b7", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["e7d532c4b43daaa3cb9a9aaa499cef5e595e41442ea7f242c14df82ec52e8d42", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["e0f1a8d0ff3d445f7fc63b45cbb9de0b1eda0b48ddea5a3f9ce48ddf1bdffd74", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["4e6ff00919a8627c92bb4e493c56e18a97baa70cb5e924506abea6003d171e0e", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["b57e0fe4e3d49aecc596d703518838a2508bb56c10c1acc73e9e5392fe1559ec", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["ff7164435a6fbdd52ca505abe92068ce615d9a288ffcad5dba46991c60e06de3", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["05d917c922ff10d310d6f4db55537a039a9835d6aa8af6f43bf1294da74bb1c4", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
  ["c56660632aa9b0df608fd63d2a5fcf8d2fbfb5bd6660ee899b84d73d396b84d5", "ee76d7a9-1767-4118-b3c0-8d287e3c11c2"],
]);
export const reviewOwner = (r) => r.member || owners.get(r.id);

// Retrospective claims on anonymous reports. Pin both account IDs so a
// subsequent GitHub account change cannot transfer the byline.
export const retrospectiveClaims = new Map([
  ["a7b59de1-62f6-4de8-b6f7-92c5cc7eadf4", {member:"ee76d7a9-1767-4118-b3c0-8d287e3c11c2", github:"812376"}],
  ["0ca3696c-54b0-4111-ac44-484f3f1fbd6b", {member:"ee76d7a9-1767-4118-b3c0-8d287e3c11c2", github:"812376"}],
]);
