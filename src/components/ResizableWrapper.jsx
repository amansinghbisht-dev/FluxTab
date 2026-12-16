import { forwardRef } from "react";
import { ResizableBox } from "react-resizable";

const ResizableWrapper = forwardRef(
  (
    {
      children,
      className,
      width,
      height,
      minConstraints,
      maxConstraints,
      onResize,
      onResizeStop,
      ...props
    },
    ref,
  ) => {
    return (
      <div ref={ref} className="w-fit h-fit relative" {...props}>
        <ResizableBox
          width={width || 200}
          height={height || 150}
          minConstraints={minConstraints || [150, 100]}
          maxConstraints={maxConstraints}
          onResize={onResize}
          className={className}
          onResizeStop={onResizeStop}
        >
          {children}
        </ResizableBox>
      </div>
    );
  },
);

export default ResizableWrapper;
