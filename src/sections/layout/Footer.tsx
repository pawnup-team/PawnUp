import { BRAND_NAME, SOURCE_URL, UPSTREAM_URL } from "@/constants";
import { Box, Link } from "@mui/material";

/**
 * Keeps the two things the licence asks for in plain sight on every page: where to get the
 * source (AGPL-3.0, section 13) and who the code was forked from.
 */
export default function Footer() {
  return (
    <Box
      component="footer"
      sx={{
        borderTop: 1,
        borderColor: "divider",
        color: "text.secondary",
        typography: "body2",
        px: { xs: 2, sm: 3, lg: 4 },
        py: 2.5,
        display: "flex",
        flexWrap: "wrap",
        columnGap: 3,
        rowGap: 0.5,
      }}
    >
      <span>
        {BRAND_NAME} is free and open source under the AGPL-3.0.{" "}
        <Link
          href={SOURCE_URL}
          underline="always"
          target="_blank"
          rel="noopener noreferrer"
        >
          Source code
        </Link>
      </span>
      <span>
        Based on{" "}
        <Link
          href={UPSTREAM_URL}
          underline="always"
          target="_blank"
          rel="noopener noreferrer"
        >
          Chesskit
        </Link>{" "}
        by GuillaumeSD.
      </span>
    </Box>
  );
}
