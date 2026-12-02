export interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void | Promise<void> };
  tone: 'info' | 'error';
}

let nextId = 1;

class Toasts {
  items = $state<Toast[]>([]);

  show(
    message: string,
    options: { action?: Toast['action']; tone?: Toast['tone']; duration?: number } = {},
  ): void {
    const toast: Toast = { id: nextId++, message, action: options.action, tone: options.tone ?? 'info' };
    // Un seul toast à la fois, comme sur mobile
    this.items = [toast];
    setTimeout(() => this.dismiss(toast.id), options.duration ?? (options.action ? 6000 : 3000));
  }

  dismiss(id: number): void {
    this.items = this.items.filter((t) => t.id !== id);
  }
}

export const toasts = new Toasts();
