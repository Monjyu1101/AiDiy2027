// BIZ UDGothic & UDMincho (2022), Zen Maru Gothic (2021). See ../*-OFL.txt.
// 文字データはフラッシュにだけ置き、DRAMに展開しない。
.section .rodata.aidiy_display_font, "a", @progbits
// リンカーが字形を先に配置しても、次回のUSB転送で先頭4 KiBから機種を確認できるようにする。
.asciz "ideaspark ESP3228LCD AiDiy ESP32 Display"
.balign 4
.global aidiy_display_font
.type aidiy_display_font, @object
aidiy_display_font:
.incbin "esp32dsp-jp-v1.bin"
.global aidiy_display_font_end
aidiy_display_font_end:
.size aidiy_display_font, .-aidiy_display_font
