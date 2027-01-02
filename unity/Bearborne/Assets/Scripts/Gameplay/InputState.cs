namespace Bearborne
{
    // One fixed-step input sample. Pressed flags are true for a single step.
    public struct InputState
    {
        public bool left;
        public bool right;
        public bool up;
        public bool down;
        public bool jump;
        public bool jumpPressed;
        public bool shoot;
        public bool shootPressed;
        public bool rollPressed;
        public bool shieldPressed;
        public bool resetPressed;
        public bool upPressed;
        public bool downPressed;
        public bool pausePressed;
    }
}
