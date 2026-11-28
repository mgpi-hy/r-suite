/** Only the newest request may update the visible result or loading state. */
export class LatestRequest {
  private version = 0
  begin(): () => boolean {
    const version = ++this.version
    return () => version === this.version
  }
  cancel(): void { this.version++ }
}
