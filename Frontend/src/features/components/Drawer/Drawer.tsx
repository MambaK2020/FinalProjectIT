import * as React from "react";
import DrawerMUI from "@mui/material/Drawer";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";

type Props = {
  open: boolean;
  onClose: () => void;
  /** ширина панели */
  width?: number | string;
  /** заголовок сверху */
  title?: string;
  /** смещение слева на десктопе (ширина Sidebar) */
  offsetLeft?: number;
  children: React.ReactNode;
};

/**
 * Выезжающая слева панель.
 * На мобильных — от края экрана.
 * На десктопе — начинается ПОСЛЕ сайдбара (offsetLeft px).
 */
export default function Drawer({
  open,
  onClose,
  width = 320,
  title,
  offsetLeft = 240, // ширина твоего Sidebar
  children,
}: Props) {
  return (
    <DrawerMUI
      open={open}
      onClose={onClose}
      anchor="left"
      ModalProps={{ keepMounted: true }}
      PaperProps={{
        sx: {
          width,
          // на мобильных от левого края, на десктопе — после сайдбара
          left: { xs: 0, md: `${offsetLeft}px` },
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 1.5,
          py: 1,
        }}
      >
        <Typography variant="subtitle1" fontWeight={700}>
          {title ?? "Menu"}
        </Typography>
        <IconButton onClick={onClose} size="small" aria-label="Close">
          ×
        </IconButton>
      </Box>
      <Divider />
      <Box sx={{ p: 1.5, overflow: "auto", height: "100%" }}>{children}</Box>
    </DrawerMUI>
  );
}
