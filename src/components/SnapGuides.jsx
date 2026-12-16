const SnapGuides = ({ guides }) => {
  const xs = guides?.x || [];
  const ys = guides?.y || [];
  if (xs.length === 0 && ys.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none"
    >
      {xs.map((x) => (
        <div
          key={`gx-${x}`}
          style={{
            left: `${x}px`,
            backgroundColor: "var(--ft-accent)",
          }}
          className="absolute top-0 bottom-0 w-px opacity-75 shadow-[0_0_8px_var(--ft-accent)]"
        />
      ))}
      {ys.map((y) => (
        <div
          key={`gy-${y}`}
          style={{
            top: `${y}px`,
            backgroundColor: "var(--ft-accent)",
          }}
          className="absolute left-0 right-0 h-px opacity-75 shadow-[0_0_8px_var(--ft-accent)]"
        />
      ))}
    </div>
  );
};

export default SnapGuides;
