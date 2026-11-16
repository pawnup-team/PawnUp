import { GitHubMark } from "@/components/icons";
import { BRAND_NAME, SOURCE_URL, UPSTREAM_URL } from "@/constants";
import { Box, Link } from "@mui/material";

/**
 * Keeps the two things the licence asks for in plain sight on every page:
 *  - the source offer (AGPL-3.0, section 13): the GitHub link below is the source link;
 *  - the attribution notice: who the code was forked from.
 * Do not remove either without replacing it.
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
        alignItems: "center",
        columnGap: 3,
        rowGap: 1,
      }}
    >
      <span>
        {BRAND_NAME} is free and open source under the AGPL-3.0.{" "}
        <Link
          href={SOURCE_URL}
          underline="always"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${BRAND_NAME} source code on GitHub`}
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 0.5,
            verticalAlign: "bottom",
          }}
        >
          <GitHubMark sx={{ fontSize: "1.1em" }} aria-hidden />
          GitHub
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
