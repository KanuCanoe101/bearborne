using UnityEngine;

namespace Bearborne
{
    public enum GameAction
    {
        None, Left, Right, Up, Down, Jump, Shoot, Roll, Shield, Reset, Pause, Confirm, Cancel, Switch, Options, Hitboxes
    }

    // Shared keyboard and gamepad action map, ported from src/core/input.js.
    // BearborneGame and the self-test both call these pure mapping helpers.
    public static class InputMap
    {
        public static readonly KeyCode[] WatchedKeys =
        {
            KeyCode.A, KeyCode.LeftArrow, KeyCode.D, KeyCode.RightArrow,
            KeyCode.W, KeyCode.UpArrow, KeyCode.S, KeyCode.DownArrow,
            KeyCode.Space, KeyCode.J, KeyCode.K, KeyCode.L, KeyCode.R,
            KeyCode.I, KeyCode.O, KeyCode.H, KeyCode.Escape, KeyCode.Return
        };

        public static GameAction ActionForKeyDown(KeyCode key)
        {
            switch (key)
            {
                case KeyCode.A:
                case KeyCode.LeftArrow: return GameAction.Left;
                case KeyCode.D:
                case KeyCode.RightArrow: return GameAction.Right;
                case KeyCode.W:
                case KeyCode.UpArrow: return GameAction.Up;
                case KeyCode.S:
                case KeyCode.DownArrow: return GameAction.Down;
                case KeyCode.Space: return GameAction.Jump;
                case KeyCode.J: return GameAction.Shoot;
                case KeyCode.K: return GameAction.Roll;
                case KeyCode.L: return GameAction.Shield;
                case KeyCode.R: return GameAction.Reset;
                case KeyCode.I: return GameAction.Switch;
                case KeyCode.O: return GameAction.Options;
                case KeyCode.H: return GameAction.Hitboxes;
                case KeyCode.Escape: return GameAction.Cancel;
                case KeyCode.Return: return GameAction.Confirm;
                default: return GameAction.None;
            }
        }

        public static GameAction ActionForPadButton(int button)
        {
            switch (button)
            {
                case 0: return GameAction.Jump;
                case 1: return GameAction.Roll;
                case 2: return GameAction.Shoot;
                case 3: return GameAction.Shield;
                case 4: return GameAction.Roll;
                case 5: return GameAction.Shield;
                case 6: return GameAction.Shoot;
                case 7: return GameAction.Shoot;
                case 8: return GameAction.Options;
                case 9: return GameAction.Switch;
                case 12: return GameAction.Up;
                case 13: return GameAction.Down;
                case 14: return GameAction.Left;
                case 15: return GameAction.Right;
                default: return GameAction.None;
            }
        }

        public static InputState Compose(bool left, bool right, bool up, bool down, bool jump, bool shoot,
            bool jumpPressed, bool shootPressed, bool rollPressed, bool shieldPressed, bool resetPressed,
            bool pausePressed, bool upPressed = false)
        {
            return new InputState
            {
                left = left,
                right = right,
                up = up,
                down = down,
                jump = jump,
                jumpPressed = jumpPressed,
                shoot = shoot,
                shootPressed = shootPressed,
                rollPressed = rollPressed,
                shieldPressed = shieldPressed,
                resetPressed = resetPressed,
                upPressed = upPressed,
                pausePressed = pausePressed
            };
        }
    }
}
