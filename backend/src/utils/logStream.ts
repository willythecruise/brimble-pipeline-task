import { EventEmitter } from 'events';

class LogStreamer extends EventEmitter {
  emitLog(deploymentId: string, message: string) {
    this.emit(`log-${deploymentId}`, message);
  }
}

export const logStreamer = new LogStreamer();
