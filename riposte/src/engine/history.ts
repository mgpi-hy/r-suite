/** Node snapshots for one case. Content edits and nested edits are undoable. */
export class EditHistory<T> {
  private past: T[] = []
  private future: T[] = []

  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }

  push(value: T): void {
    const last = this.past.at(-1)
    if (last !== undefined && JSON.stringify(last) === JSON.stringify(value)) return
    this.past = [...this.past.slice(-49), structuredClone(value)]
    this.future = []
  }

  undo(current: T): T | null {
    if (!this.canUndo) return null
    this.future = [...this.future.slice(-49), structuredClone(current)]
    return this.past.pop()!
  }

  redo(current: T): T | null {
    if (!this.canRedo) return null
    this.past = [...this.past.slice(-49), structuredClone(current)]
    return this.future.pop()!
  }
}
