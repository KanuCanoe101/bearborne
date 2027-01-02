using System;

namespace Bearborne
{
    public class LevelGrid
    {
        public readonly int TileSize;
        public readonly int Cols;
        public readonly int Rows;
        public readonly float BottomY;
        private readonly string[] tiles;
        private readonly bool canExitLeft;
        private readonly bool canExitRight;

        public LevelGrid(RoomCfg room)
        {
            TileSize = room.tileSize;
            Cols = room.cols;
            Rows = room.rows;
            BottomY = room.bottomY;
            tiles = room.tiles ?? new string[0];
            canExitLeft = room.links != null && !string.IsNullOrEmpty(room.links.left);
            canExitRight = room.links != null && !string.IsNullOrEmpty(room.links.right);
            if (tiles.Length != Rows)
            {
                throw new ArgumentException("Room tile rows do not match the room height.");
            }
            for (int r = 0; r < Rows; r++)
            {
                if (tiles[r] == null || tiles[r].Length != Cols)
                {
                    throw new ArgumentException("Room tile row " + r + " does not match the room width.");
                }
            }
        }

        // Out-of-bounds columns are drawn as walls; rows above and below are open air.
        public char TileChar(int col, int row)
        {
            if (row < 0 || row >= Rows) return '.';
            if (col < 0 || col >= Cols) return '#';
            return tiles[row][col];
        }

        // Movement and shots pass an open linked edge. An edge with no link
        // stays solid just outside the tile grid.
        public bool IsSolid(int col, int row)
        {
            if (row < 0 || row >= Rows) return false;
            if (col < 0) return !canExitLeft;
            if (col >= Cols) return !canExitRight;
            return tiles[row][col] == '#';
        }

        public bool IsLadder(int col, int row)
        {
            return TileChar(col, row) == 'L';
        }

        public static uint Hash(int col, int row)
        {
            unchecked
            {
                return (uint)col * 374761393u + (uint)row * 668265263u;
            }
        }

        public static int Mod(int n, int m)
        {
            return ((n % m) + m) % m;
        }
    }
}
