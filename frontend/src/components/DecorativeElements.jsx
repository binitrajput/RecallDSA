const TOPICS = ["Arrays", "Binary Search", "Graphs", "DP", "Trees"];

export function DecorativeElements() {
  return (
    <div
      className="pointer-events-none select-none mt-8 hidden items-center justify-between gap-6 opacity-75 lg:flex"
      aria-hidden="true"
    >
      {/* Subtle Python Binary Search Code Snippet */}
      <div className="-rotate-2 rounded-xl border border-[#FFE0E0] bg-[#FFF5F5]/55 px-4 py-3 font-mono text-[10px] leading-relaxed text-[#6B7280] shadow-xs">
        <pre>{`def binary_search(nums, target):
  left, right = 0, len(nums) - 1
  while left <= right:
    mid = (left + right) // 2
    if nums[mid] == target:
      return mid
    elif nums[mid] < target:
      left = mid + 1
    else:
      right = mid - 1`}</pre>
      </div>

      {/* Subtle Binary Tree Illustration */}
      <svg
        viewBox="0 0 180 110"
        className="h-24 w-40 text-[#FF0000]/25"
        fill="none"
      >
        <line x1="90" y1="18" x2="54" y2="52" stroke="currentColor" strokeWidth="1.5" />
        <line x1="90" y1="18" x2="126" y2="52" stroke="currentColor" strokeWidth="1.5" />
        <line x1="54" y1="52" x2="32" y2="88" stroke="currentColor" strokeWidth="1.5" />
        <line x1="54" y1="52" x2="72" y2="88" stroke="currentColor" strokeWidth="1.5" />
        <line x1="126" y1="52" x2="146" y2="88" stroke="currentColor" strokeWidth="1.5" />
        {[
          [90, 18],
          [54, 52],
          [126, 52],
          [32, 88],
          [72, 88],
          [146, 88],
        ].map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r="10"
            fill="#FFF5F5"
            stroke="#FFE0E0"
            strokeWidth="1.5"
          />
        ))}
      </svg>

      {/* Subtle Topic List Card */}
      <div className="rotate-2 rounded-xl border border-[#FFE0E0] bg-[#FFF5F5]/55 px-4 py-3 text-[11px] text-[#6B7280] shadow-xs">
        <ul className="space-y-1">
          {TOPICS.map((topic) => (
            <li key={topic} className="flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-[#FF0000]/40" />
              <span>{topic}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
