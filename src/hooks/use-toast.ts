import * as React from "react";

type ToastVariant = "default" | "destructive" | "success";

interface Toast {
  id: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastState {
  toasts: Toast[];
}

const listeners: Array<(state: ToastState) => void> = [];
let memoryState: ToastState = { toasts: [] };

function dispatch(action: { type: "ADD_TOAST"; toast: Toast } | { type: "REMOVE_TOAST"; toastId: string }) {
  if (action.type === "ADD_TOAST") {
    memoryState = { toasts: [action.toast, ...memoryState.toasts].slice(0, 3) };
  } else if (action.type === "REMOVE_TOAST") {
    memoryState = { toasts: memoryState.toasts.filter((t) => t.id !== action.toastId) };
  }
  listeners.forEach((listener) => listener(memoryState));
}

function toast(props: Omit<Toast, "id">) {
  const id = Math.random().toString(36).slice(2);
  dispatch({ type: "ADD_TOAST", toast: { ...props, id } });
  setTimeout(() => dispatch({ type: "REMOVE_TOAST", toastId: id }), props.duration ?? 4000);
}

function useToast() {
  const [state, setState] = React.useState<ToastState>(memoryState);

  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index > -1) listeners.splice(index, 1);
    };
  }, [state]);

  return { ...state, toast };
}

export { useToast, toast };
