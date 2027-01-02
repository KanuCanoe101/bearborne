using System;
using System.Collections.Generic;

namespace Bearborne
{
    // Kanu's movement and animation state, ported from src/entities/player.js.
    // This slice covers running, jumping, rolling, wall slides and wall jumps,
    // wall/blocker collision, one-way platforms, ladders, and shooting poses.
    public class PlayerState
    {
        public readonly SettingsData settings;
        public readonly PlayerCfg cfg;
        private LevelGrid grid;
        private readonly AnimationBank animations;
        public readonly SpawnDef spawn;

        public string characterId = "kanu";
        public float x;
        public float y;
        public float w;
        public float h;
        public readonly float standH;
        public float vx;
        public float vy;
        public int facing = 1;
        public bool onGround;
        public string supportType;
        public float health;
        public float maxHealth;
        public int lives;
        public int maxLives;

        public float coyote;
        public float jumpBuffer;
        public float dropThroughTimer;
        public bool jumpCutAvailable;
        public float landTimer;
        public float invincibleTimer;
        public float hurtTimer;
        public float hurtStunTimer;
        public float shootPoseTimer;
        public string shootPoseSuffix;
        public bool rolling;
        public int rollDir = 1;
        public float rollTimer;
        public bool wallSliding;
        public int wallSlideDir;
        public float wallCoyoteTimer;
        public int wallCoyoteDir;
        public float wallJumpLock;
        public bool shielded;
        public bool envIce;
        public float envSlow = 1f;
        public float slowTimer;
        public float slowFactor = 1f;
        public bool onLadder;
        public List<Aabb> extraPlatforms;
        public int ladderCol;
        public float ladderX;
        public string anim = "idle-front";
        public float animTime;

        public PlayerState(SettingsData settings, SpawnDef spawn, AnimationBank animations, LevelGrid grid)
        {
            this.settings = settings;
            cfg = settings.player;
            this.animations = animations;
            this.grid = grid;
            this.spawn = spawn ?? new SpawnDef();
            w = cfg.body.width;
            h = cfg.body.height;
            standH = h;
            maxHealth = settings.health.max;
            maxLives = settings.lives.max;
            health = maxHealth;
            lives = settings.lives.start;
            Reset();
        }

        public float CenterX { get { return x + w / 2f; } }
        public float CenterY { get { return y + h / 2f; } }
        public float FeetY { get { return y + h; } }

        public Aabb BodyBox()
        {
            return new Aabb { x = x, y = y, w = w, h = h };
        }

        public Aabb FeetBox()
        {
            BoxCfg f = cfg.feet;
            return new Aabb
            {
                x = x + (w - f.width) / 2f,
                y = y + h - f.height,
                w = f.width,
                h = f.height
            };
        }

        public void Reset()
        {
            health = maxHealth;
            lives = settings.lives.start;
            w = cfg.body.width;
            h = standH;
            x = spawn.x;
            y = spawn.y;
            facing = spawn.facing >= 0 ? 1 : -1;
            vx = 0f;
            vy = 0f;
            onGround = false;
            supportType = null;
            coyote = 0f;
            jumpBuffer = 0f;
            dropThroughTimer = 0f;
            jumpCutAvailable = false;
            landTimer = 0f;
            invincibleTimer = 0f;
            hurtTimer = 0f;
            hurtStunTimer = 0f;
            shootPoseTimer = 0f;
            shootPoseSuffix = null;
            rolling = false;
            rollDir = 1;
            rollTimer = 0f;
            wallSliding = false;
            wallSlideDir = 0;
            wallCoyoteTimer = 0f;
            wallCoyoteDir = 0;
            wallJumpLock = 0f;
            shielded = false;
            envIce = false;
            envSlow = 1f;
            slowTimer = 0f;
            slowFactor = 1f;
            onLadder = false;
            ladderCol = 0;
            ladderX = 0f;
            anim = "idle-front";
            animTime = 0f;
        }

        // Brief invincibility blocks repeated hits; knockback and a short hurt
        // pose follow src/entities/player.js takeHit.
        public bool TakeHit(float damage, float sourceX)
        {
            if (invincibleTimer > 0f || health <= 0f) return false;
            HurtCfg h = cfg.hurt;
            health = Math.Max(0f, health - Math.Max(0f, damage));
            invincibleTimer = h.invincibleSeconds;
            hurtTimer = h.poseSeconds;
            hurtStunTimer = h.stunSeconds;
            shootPoseTimer = 0f;
            shootPoseSuffix = null;
            onLadder = false;

            if (rolling)
            {
                // Stop the dash. A low roll under a ceiling stays low, but a normal
                // roll in the open stands up so the knockback can move Kanu.
                rollTimer = 0f;
                if (CanStand()) FinishRoll();
            }
            if (!rolling)
            {
                float dir = CenterX >= sourceX ? 1f : -1f;
                vx = dir * h.knockbackX;
                vy = h.knockbackY;
                onGround = false;
                supportType = null;
                coyote = 0f;
                wallSliding = false;
                wallSlideDir = 0;
                wallCoyoteTimer = 0f;
                wallCoyoteDir = 0;
                wallJumpLock = 0f;
                jumpBuffer = 0f;
                jumpCutAvailable = false;
                landTimer = 0f;
            }
            anim = "hurt";
            animTime = 0f;
            return true;
        }

        // Respawn at a checkpoint or the stage start. Keeps the current life
        // count, restores health, and gives the short respawn invincibility.
        public void ReviveAt(float px, float py, int facingDir, float invincibleSeconds)
        {
            health = maxHealth;
            w = cfg.body.width;
            h = standH;
            x = px;
            y = py;
            facing = facingDir >= 0 ? 1 : -1;
            vx = 0f;
            vy = 0f;
            onGround = false;
            supportType = null;
            coyote = 0f;
            jumpBuffer = 0f;
            dropThroughTimer = 0f;
            jumpCutAvailable = false;
            landTimer = 0f;
            invincibleTimer = Math.Max(0f, invincibleSeconds);
            hurtTimer = 0f;
            hurtStunTimer = 0f;
            shootPoseTimer = 0f;
            shootPoseSuffix = null;
            rolling = false;
            rollDir = 1;
            rollTimer = 0f;
            wallSliding = false;
            wallSlideDir = 0;
            wallCoyoteTimer = 0f;
            wallCoyoteDir = 0;
            wallJumpLock = 0f;
            shielded = false;
            envIce = false;
            envSlow = 1f;
            slowTimer = 0f;
            slowFactor = 1f;
            onLadder = false;
            ladderCol = 0;
            ladderX = 0f;
            anim = "idle-front";
            animTime = 0f;
        }

        public void SetCharacter(string id)
        {
            characterId = string.IsNullOrEmpty(id) ? "kanu" : id;
        }

        public void SetGrid(LevelGrid newGrid)
        {
            if (newGrid != null) grid = newGrid;
        }

        // Small horizontal shove from outside forces (Dust Devil pull, Winter gust).
        // Keeps tile collision and does not touch the player's input speed.
        public void NudgeX(float dx)
        {
            if (Math.Abs(dx) < 0.0001f) return;
            x += dx;
            float T = grid.TileSize;
            int top = (int)Math.Floor((y + 1f) / T);
            int bottom = (int)Math.Floor((y + h - 1f) / T);
            if (dx > 0f)
            {
                int col = (int)Math.Floor((x + w - 0.001f) / T);
                for (int row = top; row <= bottom; row++)
                {
                    if (grid.IsSolid(col, row)) { x = col * T - w; return; }
                }
            }
            else
            {
                int col = (int)Math.Floor(x / T);
                for (int row = top; row <= bottom; row++)
                {
                    if (grid.IsSolid(col, row)) { x = (col + 1) * T; return; }
                }
            }
        }

        public void StartShootPose(string suffix, float seconds)
        {
            shootPoseSuffix = suffix;
            shootPoseTimer = Math.Max(0f, seconds);
        }

        // True when a standing body fits at the current feet position.
        private bool CanStand()
        {
            float T = grid.TileSize;
            float top = FeetY - standH;
            float bottom = FeetY - 0.001f;
            int c1 = (int)Math.Floor(x / T);
            int c2 = (int)Math.Floor((x + w - 0.001f) / T);
            int r1 = (int)Math.Floor(top / T);
            int r2 = (int)Math.Floor(bottom / T);
            for (int r = r1; r <= r2; r++)
            {
                for (int c = c1; c <= c2; c++)
                {
                    if (grid.IsSolid(c, r)) return false;
                }
            }
            return true;
        }

        private bool ProbeWall(int dir, List<Aabb> blockers)
        {
            float T = grid.TileSize;
            float probeX = dir > 0 ? x + w + 1f : x - 1f;
            int col = (int)Math.Floor(probeX / T);
            int top = (int)Math.Floor((y + 4f) / T);
            int bottom = (int)Math.Floor((y + h - 6f) / T);
            for (int row = top; row <= bottom; row++)
            {
                if (grid.IsSolid(col, row)) return true;
            }
            float py1 = y + 4f;
            float py2 = y + h - 6f;
            if (blockers != null)
            {
                for (int i = 0; i < blockers.Count; i++)
                {
                    Aabb b = blockers[i];
                    if (probeX >= b.x && probeX <= b.x + b.w && py2 > b.y && py1 < b.y + b.h) return true;
                }
            }
            return false;
        }

        // ---------- roll ----------

        private bool StartRoll(int axis)
        {
            if (rolling || !onGround || onLadder || hurtStunTimer > 0f) return false;
            RollCfg rc = cfg.roll;
            int dir = axis != 0 ? axis : (facing >= 0 ? 1 : -1);
            rolling = true;
            rollDir = dir;
            facing = dir;
            rollTimer = rc.durationSeconds;
            h = rc.height;
            y += standH - rc.height; // keep the feet planted
            vx = dir * rc.speed;
            vy = 0f;
            wallSliding = false;
            wallSlideDir = 0;
            wallJumpLock = 0f;
            wallCoyoteTimer = 0f;
            wallCoyoteDir = 0;
            jumpBuffer = 0f;
            jumpCutAvailable = false;
            landTimer = 0f;
            shootPoseSuffix = null;
            shootPoseTimer = 0f;
            anim = "roll";
            animTime = 0f;
            return true;
        }

        private void FinishRoll()
        {
            if (!rolling) return;
            float add = standH - h;
            h = standH;
            y -= add;
            rolling = false;
            rollTimer = 0f;
            vx = 0f;
        }

        private void UpdateRoll(float dt, InputState input, List<Aabb> blockers)
        {
            // Standing checks keep rolls grounded the same way as normal movement.
            if (onGround)
            {
                string support = StaticSupportBelow();
                if (support == null)
                {
                    onGround = false;
                    supportType = null;
                    coyote = cfg.coyoteTime;
                }
                else
                {
                    supportType = support;
                }
            }

            // Roll jump: jump while staying rolled (the low roll body fits tight
            // spaces). Space works on the ground or in the short coyote window.
            bool jumpHeld = input.jump;
            if (hurtStunTimer <= 0f && jumpBuffer > 0f && (onGround || coyote > 0f))
            {
                vy = cfg.jumpVelocity;
                onGround = false;
                supportType = null;
                coyote = 0f;
                jumpBuffer = 0f;
                jumpCutAvailable = true;
                landTimer = 0f;
            }
            // Let go of jump early for a short hop, as in a standing jump.
            if (jumpCutAvailable && !jumpHeld && vy < 0f)
            {
                vy *= cfg.jumpCutMultiplier;
                jumpCutAvailable = false;
            }

            if (rollTimer > 0f) rollTimer = Math.Max(0f, rollTimer - dt);
            bool lowGap = !CanStand();
            // The dash carries on under a low ceiling and through the air (a roll
            // jump). It ends only on the ground, once there is room to stand up.
            bool moving = rollTimer > 0f || lowGap || !onGround;
            vx = moving ? rollDir * cfg.roll.speed : 0f;
            MoveX(dt, blockers);

            if (!moving && CanStand())
            {
                FinishRoll();
                UpdateAnimation(dt);
                return;
            }

            if (!onGround)
            {
                vy = Math.Min(vy + cfg.gravity * dt, cfg.maxFallSpeed);
                MoveY(dt);
            }
            else
            {
                vy = 0f;
            }

            // Just landed and the dash is over: stand up now if there is room.
            if (onGround && rollTimer <= 0f && CanStand())
            {
                FinishRoll();
            }
            UpdateAnimation(dt);
        }

        private bool FindLadder(bool up, bool down, out int col, out float snapX)
        {
            float T = grid.TileSize;
            col = (int)Math.Floor(CenterX / T);
            float center = col * T + T / 2f;
            snapX = center - w / 2f;
            if (Math.Abs(CenterX - center) > T * 0.75f) return false;
            int bodyTop = (int)Math.Floor((y + 4f) / T);
            int bodyBottom = (int)Math.Floor((y + h - 4f) / T);

            if (up || !onGround)
            {
                for (int row = bodyTop; row <= bodyBottom; row++)
                {
                    if (grid.IsLadder(col, row)) return true;
                }
            }
            if (down)
            {
                int first = (int)Math.Floor((y + h - 0.01f) / T);
                for (int row = first; row <= first + 2; row++)
                {
                    if (row * T >= y + h - 3f && grid.IsLadder(col, row)) return true;
                }
            }
            return false;
        }

        private void AttachLadder(int col, float snapX)
        {
            onLadder = true;
            ladderCol = col;
            ladderX = snapX;
            x = snapX;
            vx = 0f;
            vy = 0f;
            onGround = false;
            supportType = null;
            wallSliding = false;
            wallSlideDir = 0;
            wallCoyoteTimer = 0f;
            wallJumpLock = 0f;
            jumpBuffer = 0f;
            jumpCutAvailable = false;
            landTimer = 0f;
        }

        private void UpdateLadder(float dt, int axis, bool up, bool down, bool jumpPressed)
        {
            float T = grid.TileSize;
            int col = ladderCol;
            x = ladderX;
            if (axis != 0) facing = axis;

            // Jumping leaves the ladder.
            if (jumpPressed)
            {
                onLadder = false;
                vy = cfg.jumpVelocity * 0.9f;
                vx = axis * cfg.runSpeed;
                onGround = false;
                jumpCutAvailable = true;
                jumpBuffer = 0f;
                landTimer = 0f;
                coyote = 0f;
                return;
            }

            vx = 0f;
            vy = ((down ? 1 : 0) - (up ? 1 : 0)) * cfg.ladderSpeed;
            if (vy == 0f) return;
            y += vy * dt;

            if (vy < 0f)
            {
                // Top of the ladder: step onto the tile above, or hop off an open top.
                int r = (int)Math.Floor((y + h - 0.01f) / T);
                while (r >= 0 && grid.IsLadder(col, r)) r--;
                int topRow = r + 1;
                if (FeetY <= topRow * T + 0.01f)
                {
                    char above = grid.TileChar(col, topRow - 1);
                    if (above == '=' || above == '#')
                    {
                        y = (topRow - 1) * T - h;
                        onLadder = false;
                        onGround = true;
                        supportType = above == '=' ? "oneway" : "ground";
                        vy = 0f;
                        coyote = 0f;
                    }
                    else
                    {
                        y = topRow * T - h;
                        onLadder = false;
                        vy = -cfg.ladderTopHop;
                        onGround = false;
                        coyote = 0f;
                    }
                    return;
                }
                // A solid ceiling in the ladder column stops the climb.
                int headRow = (int)Math.Floor((y + 0.5f) / T);
                if (grid.IsSolid(col, headRow))
                {
                    y = (headRow + 1) * T;
                    vy = 0f;
                }
            }
            else
            {
                // Bottom of the ladder: land on solid ground, or drop off the last rung.
                int feetRow = (int)Math.Floor((y + h + 0.01f) / T);
                int found = -9999;
                int[] candidates = { feetRow, feetRow + 1, feetRow - 1, feetRow - 2 };
                for (int i = 0; i < candidates.Length; i++)
                {
                    if (grid.IsLadder(col, candidates[i]))
                    {
                        found = candidates[i];
                        break;
                    }
                }
                if (found == -9999) return;
                int bottomRow = found;
                while (grid.IsLadder(col, bottomRow + 1)) bottomRow++;
                float bottomEdge = (bottomRow + 1) * T;
                if (FeetY >= bottomEdge - 0.01f)
                {
                    y = bottomEdge - h;
                    onLadder = false;
                    vy = 0f;
                    coyote = 0f;
                    if (grid.IsSolid(col, bottomRow + 1))
                    {
                        onGround = true;
                        supportType = "ground";
                    }
                    else
                    {
                        onGround = false;
                    }
                }
            }
        }

        public void Update(float dt, InputState input, List<Aabb> blockers = null)
        {
            coyote = Math.Max(0f, coyote - dt);
            wallCoyoteTimer = Math.Max(0f, wallCoyoteTimer - dt);
            wallJumpLock = Math.Max(0f, wallJumpLock - dt);
            dropThroughTimer = Math.Max(0f, dropThroughTimer - dt);
            landTimer = Math.Max(0f, landTimer - dt);
            invincibleTimer = Math.Max(0f, invincibleTimer - dt);
            hurtTimer = Math.Max(0f, hurtTimer - dt);
            hurtStunTimer = Math.Max(0f, hurtStunTimer - dt);
            if (slowTimer > 0f)
            {
                slowTimer = Math.Max(0f, slowTimer - dt);
                if (slowTimer == 0f) slowFactor = 1f;
            }
            if (shootPoseTimer > 0f)
            {
                shootPoseTimer = Math.Max(0f, shootPoseTimer - dt);
                if (shootPoseTimer == 0f) shootPoseSuffix = null;
            }

            jumpBuffer = input.jumpPressed ? cfg.jumpBufferTime : Math.Max(0f, jumpBuffer - dt);

            // Roll state has its own movement path and ignores normal control.
            if (rolling)
            {
                UpdateRoll(dt, input, blockers);
                return;
            }

            int rawAxis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
            int axis = hurtStunTimer > 0f ? 0 : rawAxis;

            // Ladder state has its own movement path.
            if (onLadder)
            {
                UpdateLadder(dt, axis, input.up, input.down, input.jumpPressed);
                UpdateAnimation(dt);
                return;
            }
            if (hurtStunTimer <= 0f && (input.up || input.down))
            {
                int col;
                float snapX;
                if (FindLadder(input.up, input.down, out col, out snapX))
                {
                    AttachLadder(col, snapX);
                    UpdateLadder(dt, axis, input.up, input.down, input.jumpPressed);
                    UpdateAnimation(dt);
                    return;
                }
            }

            // Standing checks: fall off a ledge when there is no support below.
            if (onGround)
            {
                string support = StaticSupportBelow();
                if (support == null)
                {
                    onGround = false;
                    supportType = null;
                    coyote = cfg.coyoteTime;
                }
                else
                {
                    supportType = support;
                }
            }

            // Roll starts from the ground and keeps the direction of the held key,
            // or the current facing when no direction is held.
            if (hurtStunTimer <= 0f && input.rollPressed && onGround)
            {
                if (StartRoll(rawAxis))
                {
                    UpdateRoll(dt, input, blockers);
                    return;
                }
            }

            // A wall slide, once started, stays latched to its wall: horizontal input
            // can turn the bear to aim shots, but it does not pull the bear off the
            // wall. Landing or jumping clears the latch.
            bool onWall = wallSlideDir != 0 && !onGround && ProbeWall(wallSlideDir, blockers);
            if (!onWall) wallSlideDir = 0;

            // Horizontal speed: fast acceleration gives a snappy start and stop.
            // During a wall-jump kick, keep the facing and speed away from the wall.
            if (wallJumpLock <= 0f)
            {
                if (axis != 0) facing = axis;
                if (onWall)
                {
                    vx = 0f;
                }
                else
                {
                    bool icy = onGround && envIce;
                    float speedScale = (slowTimer > 0f ? slowFactor : 1f) * envSlow;
                    float accel = onGround
                        ? (axis != 0
                            ? (icy ? cfg.iceAccel : cfg.groundAccel)
                            : (icy ? cfg.iceDecel : cfg.groundDecel))
                        : (axis != 0 ? cfg.airAccel : cfg.airDecel);
                    vx = MoveToward(vx, axis * cfg.runSpeed * speedScale, accel * dt);
                }
            }

            MoveX(dt, blockers);

            // Touching a wall while airborne starts the wall-slide window. A latched
            // slide keeps touching its wall even when the direction key is released.
            int touchDir = 0;
            if (!onGround && axis != 0 && ProbeWall(axis, blockers)) touchDir = axis;
            if (onWall) touchDir = wallSlideDir;
            if (touchDir != 0)
            {
                wallCoyoteTimer = cfg.wallCoyoteTime;
                wallCoyoteDir = touchDir;
            }

            // Jump order: drop-through, wall jump, then normal jump. Hurt stun blocks jumps.
            bool canJump = hurtStunTimer <= 0f;
            if (canJump && jumpBuffer > 0f && input.down && onGround && supportType == "oneway")
            {
                dropThroughTimer = cfg.dropThroughTime;
                y += 1f;
                onGround = false;
                supportType = null;
                coyote = 0f;
                jumpBuffer = 0f;
                jumpCutAvailable = false;
                landTimer = 0f;
            }
            else if (canJump && jumpBuffer > 0f && !onGround && wallCoyoteTimer > 0f && wallCoyoteDir != 0)
            {
                int dir = wallCoyoteDir;
                vx = -dir * cfg.wallJumpVelocityX;
                vy = cfg.wallJumpVelocityY;
                facing = -dir;
                wallJumpLock = cfg.wallJumpLock;
                wallCoyoteTimer = 0f;
                wallCoyoteDir = 0;
                wallSlideDir = 0;
                wallSliding = false;
                jumpBuffer = 0f;
                jumpCutAvailable = true;
                coyote = 0f;
            }
            else if (canJump && jumpBuffer > 0f && (onGround || coyote > 0f))
            {
                vy = cfg.jumpVelocity;
                onGround = false;
                supportType = null;
                coyote = 0f;
                jumpBuffer = 0f;
                jumpCutAvailable = true;
                landTimer = 0f;
            }

            if (jumpCutAvailable && !input.jump && vy < 0f)
            {
                vy *= cfg.jumpCutMultiplier;
                jumpCutAvailable = false;
            }

            bool slidingNow = false;
            if (!onGround)
            {
                vy = Math.Min(vy + cfg.gravity * dt, cfg.maxFallSpeed);
                // Falling while pressing toward a wall starts the slide. After that
                // the slide stays latched until landing, a jump, or the wall ends.
                if (wallSlideDir == 0 && touchDir != 0 && vy > 0f) wallSlideDir = touchDir;
                if (wallSlideDir != 0)
                {
                    if (vy > 0f && ProbeWall(wallSlideDir, blockers))
                    {
                        vy = Math.Min(vy, cfg.wallSlideSpeed);
                        slidingNow = true;
                        // Pressing into the wall keeps the old facing rule; pressing
                        // away only turns the bear so shots can go behind it.
                        if (axis == wallSlideDir) facing = axis;
                    }
                    else if (!ProbeWall(wallSlideDir, blockers))
                    {
                        wallSlideDir = 0;
                    }
                }
                MoveY(dt);
            }
            else
            {
                vy = 0f;
                wallSlideDir = 0;
            }
            if (onGround) wallSlideDir = 0;
            wallSliding = slidingNow && !onGround;

            // Pit falls are handled by SliceSimulation so it can lose a life
            // and respawn at the active checkpoint.
            UpdateAnimation(dt);
        }

        private static float MoveToward(float current, float target, float maxDelta)
        {
            if (Math.Abs(target - current) <= maxDelta) return target;
            return current + Math.Sign(target - current) * maxDelta;
        }

        private string StaticSupportBelow()
        {
            float T = grid.TileSize;
            Aabb feet = FeetBox();
            int row = (int)Math.Floor((y + h + 0.5f) / T);
            int c1 = (int)Math.Floor(feet.x / T);
            int c2 = (int)Math.Floor((feet.x + feet.w - 0.001f) / T);
            bool oneWay = false;
            for (int col = c1; col <= c2; col++)
            {
                char t = grid.TileChar(col, row);
                if (t == '#') return "ground";
                if (t == '=') oneWay = true;
            }
            if (extraPlatforms != null)
            {
                float feetY = y + h;
                for (int i = 0; i < extraPlatforms.Count; i++)
                {
                    Aabb p = extraPlatforms[i];
                    if (feet.x < p.x + p.w && feet.x + feet.w > p.x && Math.Abs(feetY - p.y) < 0.75f) oneWay = true;
                }
            }
            return oneWay ? "oneway" : null;
        }

        private void MoveX(float dt, List<Aabb> blockers)
        {
            if (vx == 0f) return;
            float T = grid.TileSize;
            x += vx * dt;
            int top = (int)Math.Floor((y + 1f) / T);
            int bottom = (int)Math.Floor((y + h - 1f) / T);

            if (vx > 0f)
            {
                int col = (int)Math.Floor((x + w - 0.001f) / T);
                for (int row = top; row <= bottom; row++)
                {
                    if (grid.IsSolid(col, row))
                    {
                        x = col * T - w;
                        vx = 0f;
                        return;
                    }
                }
            }
            else
            {
                int col = (int)Math.Floor(x / T);
                for (int row = top; row <= bottom; row++)
                {
                    if (grid.IsSolid(col, row))
                    {
                        x = (col + 1) * T;
                        vx = 0f;
                        return;
                    }
                }
            }

            // Closed gates and barriers are thin blockers, not tile cells.
            if (blockers != null && blockers.Count > 0)
            {
                Aabb body = BodyBox();
                for (int i = 0; i < blockers.Count; i++)
                {
                    Aabb b = blockers[i];
                    if (!Aabb.Overlaps(body, b)) continue;
                    if (vx > 0f) x = b.x - w;
                    else x = b.x + b.w;
                    vx = 0f;
                    return;
                }
            }
        }

        private void MoveY(float dt)
        {
            float T = grid.TileSize;
            float prevFeet = y + h;
            float prevTop = y;
            y += vy * dt;
            float newFeet = y + h;

            if (vy >= 0f)
            {
                float landY = float.PositiveInfinity;
                string landType = null;
                int rowStart = (int)Math.Floor((prevFeet - 0.001f) / T);
                int rowEnd = (int)Math.Floor(newFeet / T);
                Aabb feet = FeetBox();
                int c1 = (int)Math.Floor(feet.x / T);
                int c2 = (int)Math.Floor((feet.x + feet.w - 0.001f) / T);

                for (int row = rowStart; row <= rowEnd; row++)
                {
                    float top = row * T;
                    if (prevFeet <= top + 0.01f && newFeet >= top)
                    {
                        for (int col = c1; col <= c2; col++)
                        {
                            if (grid.IsSolid(col, row))
                            {
                                if (top < landY)
                                {
                                    landY = top;
                                    landType = "ground";
                                }
                            }
                        }
                    }
                }

                for (int row = rowStart; row <= rowEnd; row++)
                {
                    float top = row * T;
                    if (prevFeet <= top + 0.01f && newFeet >= top)
                    {
                        for (int col = c1; col <= c2; col++)
                        {
                            if (grid.TileChar(col, row) == '=' && dropThroughTimer <= 0f)
                            {
                                if (top < landY)
                                {
                                    landY = top;
                                    landType = "oneway";
                                }
                            }
                        }
                    }
                }

                if (extraPlatforms != null)
                {
                    for (int i = 0; i < extraPlatforms.Count; i++)
                    {
                        Aabb p = extraPlatforms[i];
                        if (feet.x >= p.x + p.w || feet.x + feet.w <= p.x) continue;
                        if (prevFeet <= p.y + 0.01f && newFeet >= p.y && p.y < landY)
                        {
                            landY = p.y;
                            landType = "oneway";
                        }
                    }
                }

                if (!float.IsPositiveInfinity(landY))
                {
                    y = landY - h;
                    vy = 0f;
                    onGround = true;
                    supportType = landType;
                    landTimer = cfg.landHoldTime;
                    jumpCutAvailable = false;
                    wallJumpLock = 0f;
                    wallCoyoteTimer = 0f;
                    wallSliding = false;
                    wallSlideDir = 0;
                    coyote = 0f;
                    return;
                }
                onGround = false;
                supportType = null;
            }
            else
            {
                int row = (int)Math.Floor((y + 0.001f) / T);
                int prevRow = (int)Math.Floor(prevTop / T);
                int bodyLeft = (int)Math.Floor((x + 0.5f) / T);
                int bodyRight = (int)Math.Floor((x + w - 0.5f) / T);
                for (int r = row; r <= prevRow; r++)
                {
                    float bottomEdge = (r + 1) * T;
                    if (prevTop >= bottomEdge - 0.01f && y < bottomEdge)
                    {
                        for (int col = bodyLeft; col <= bodyRight; col++)
                        {
                            if (grid.IsSolid(col, r))
                            {
                                y = bottomEdge;
                                vy = 0f;
                                return;
                            }
                        }
                    }
                }
            }
        }

        private void UpdateAnimation(float dt)
        {
            string next;
            if (hurtTimer > 0f)
            {
                next = "hurt";
            }
            else if (rolling)
            {
                next = rollTimer > 0f ? "roll" : "duck";
            }
            else if (wallSliding)
            {
                if (shootPoseTimer > 0f && shootPoseSuffix != null)
                {
                    // The wall-slide shoot sheets show the bear firing away from the wall.
                    if (shootPoseSuffix == "up" || shootPoseSuffix == "45") next = "wall-slide-shoot-up-45";
                    else next = "wall-slide-shoot-straight";
                }
                else
                {
                    next = "wall-slide";
                }
            }
            else if (onLadder)
            {
                next = "climb";
            }
            else if (shielded)
            {
                next = "shield";
            }
            else if (shootPoseTimer > 0f && shootPoseSuffix != null)
            {
                if (!onGround)
                {
                    next = "jump-shoot-" + shootPoseSuffix;
                }
                else if (Math.Abs(vx) > 7f)
                {
                    next = (Math.Abs(vx) < animations.walkToRunSpeed ? "walk" : "run") + "-shoot-" + shootPoseSuffix;
                }
                else
                {
                    next = "shoot-" + shootPoseSuffix;
                }
            }
            else if (!onGround)
            {
                next = "jump";
            }
            else if (landTimer > 0f && Math.Abs(vx) < animations.walkToRunSpeed)
            {
                next = "land";
            }
            else if (Math.Abs(vx) > 7f)
            {
                next = Math.Abs(vx) < animations.walkToRunSpeed ? "walk" : "run";
            }
            else
            {
                next = "idle-front";
            }

            if (next != anim)
            {
                anim = next;
                animTime = 0f;
            }
            animTime += dt;
        }

        public int CurrentFrame()
        {
            AnimEntry meta = animations.Get(anim);
            if (meta == null || meta.frames <= 0) return 0;
            int raw = (int)Math.Floor(animTime * meta.fps);
            bool loop = meta.loop || anim == "shield";
            return loop ? raw % meta.frames : Math.Min(raw, meta.frames - 1);
        }
    }
}
