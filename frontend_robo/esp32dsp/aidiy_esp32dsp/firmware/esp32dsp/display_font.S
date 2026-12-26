// BIZ UDGothic & UDMincho (2022), Zen Maru Gothic (2021). See ../*-OFL.txt.
// 通常の文字データはフラッシュに置き、使う16字だけをRAMに展開する。
.section .rodata.aidiy_display_font, "a", @progbits
// リンカーが字形を先に配置しても、次回のUSB転送で先頭4 KiBから機種を確認できるようにする。
.asciz "ideaspark ESP3228LCD AiDiy ESP32 Display"
.balign 4
.global aidiy_display_font
.type aidiy_display_font, @object
aidiy_display_font:
.incbin "esp32dsp-jp-z1.bin"
.global aidiy_display_font_end
aidiy_display_font_end:
.size aidiy_display_font, .-aidiy_display_font

// 待受の64×64アイコン。RGB565リトルエンディアンでフラッシュから帯ごとに描く。
.balign 4
.global aidiy_boot_logo
.type aidiy_boot_logo, @object
aidiy_boot_logo:
.incbin "AiDiy_6464.rgb565"
.size aidiy_boot_logo, .-aidiy_boot_logo

.balign 4
// 待受・SD状態・タッチメニューの16階調字形表。操作案内と在席離席の大きな文字も収録する。
.global aidiy_ui_font
.type aidiy_ui_font, @object
aidiy_ui_font:
.incbin "ui-font-v1.bin"
.global aidiy_ui_font_end
aidiy_ui_font_end:
.size aidiy_ui_font, .-aidiy_ui_font

// pico facefinder, Copyright (c) 2013 Nenad Markus, MIT.
.balign 4
.global aidiy_faces
.type aidiy_faces, @object
aidiy_faces:
.incbin "facefinder.bin"
.global aidiy_faces_end
aidiy_faces_end:
.size aidiy_faces, .-aidiy_faces
