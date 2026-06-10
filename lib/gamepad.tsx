// GamepadManager.ts
type connectCallback = (connected: boolean) => void;
type ButtonCallback = (pressed: boolean, value: number) => void;
type AxisCallback = (value: number) => void;

interface GamepadCallbacks {
  connection: connectCallback;
  buttons?: Record<number, ButtonCallback>;
  axes?: Record<number, AxisCallback>;
}

export class GamepadManager {
  private gamepadIndex: number | null = null;
  private animationFrame: number = 0;
  private callbacks: GamepadCallbacks = {connection: ()=>{}};
  private previousButtons: GamepadButton[] = [];
  private previousAxes: number[] = [];
  private polling: boolean = false;

  constructor() {
    window.addEventListener("gamepadconnected", this.handleConnect);
    window.addEventListener("gamepaddisconnected", this.handleDisconnect);
  }

  private handleConnect = (e: GamepadEvent) => {
    if (this.gamepadIndex === null) {
      this.gamepadIndex = e.gamepad.index;
      this.startPolling();
      console.log("Gamepad connected:", e.gamepad);
    }
  };

  private handleDisconnect = (e: GamepadEvent) => {
    if (e.gamepad.index === this.gamepadIndex) {
        this.callbacks.connection(false)
      this.stopPolling();
      this.gamepadIndex = null;
      console.log("Gamepad disconnected:", e.gamepad);
    }
  };

  public setCallbacks(callbacks: GamepadCallbacks) {
    this.callbacks = callbacks;
  }

  private startPolling() {
    this.polling = true;
    this.pollLoop();
  }

  private stopPolling() {
    this.callbacks.connection(false)
    this.polling = false;
    cancelAnimationFrame(this.animationFrame);
  }

  private pollLoop = () => {
    const gamepads = navigator.getGamepads();
    const gamepad = this.gamepadIndex !== null ? gamepads[this.gamepadIndex] : null;
  
    if (gamepad) {
    this.callbacks.connection(true)
      // Handle buttons
      gamepad.buttons.forEach((btn, i) => {
        const prev = this.previousButtons[i] || { pressed: false, value: 0 };
        if(i == 4 || i == 5){
            this.callbacks.buttons?.[i]?.(btn.pressed, btn.value);
        }
        else if (btn.pressed !== prev.pressed || btn.value !== prev.value) {
          this.callbacks.buttons?.[i]?.(btn.pressed, btn.value);
        }
      });
  
      // Clone button states to avoid readonly type issue
      this.previousButtons = gamepad.buttons.map(b => ({ pressed: b.pressed, value: b.value, "touched": b.touched }));
  
      // Handle axes
      gamepad.axes.forEach((axis, i) => {
        const prev = this.previousAxes[i] ?? 0;
        
        this.callbacks.axes?.[i]?.(axis);
        
      });
  
      // Clone axes
      this.previousAxes = [...gamepad.axes];
    } else {
        this.callbacks.connection(false)
    }
  
    if (this.polling) {
      this.animationFrame = requestAnimationFrame(this.pollLoop);
    }
  };
  

  public destroy() {
    this.callbacks.connection(false)
    this.stopPolling();
    window.removeEventListener("gamepadconnected", this.handleConnect);
    window.removeEventListener("gamepaddisconnected", this.handleDisconnect);
  }
}
