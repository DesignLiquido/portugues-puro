# Chamadas à API do Windows no Português Puro original

O Português Puro original (PAL-1000) conversa com o Windows pelo comando `Processe`:

```
Processe "kernel32.dll" "MulDiv" com o número e o numerador desta fração e o denominador desta fração retornando o número.
```

Este arquivo lista todas as funções do Windows chamadas pelo código-fonte original e diz se um navegador consegue fazer o mesmo.

**Fonte:** todos os `Processe "<dll>" "<função>"` dos seis arquivos `.pop` do PAL-1000 e das pastas de exemplo do CEL-1000. Chamadas comentadas aparecem à parte. São 213 funções distintas: 210 em uso, chamadas de 356 lugares no PAL-1000, e 3 que só aparecem em comentários. As cópias do CEL-1000 não chamam nenhuma função que o PAL-1000 não chame.

**Coluna de quantidade:** pontos de chamada no PAL-1000. Cada pasta do CEL-1000 tem uma cópia mais antiga da mesma biblioteca, por isso elas não são contadas de novo.

**Veredito:**

- **Sim:** um navegador consegue fazer, em geral com Canvas 2D, Web Audio, `fetch` ou JavaScript puro. "Emulado" quer dizer que o interpretador precisa manter por conta própria o estado que ficaria do lado do Windows (identificadores, heaps, um console, um sistema de arquivos virtual), porque o navegador não tem nada disso.
- **Não:** um navegador não consegue fazer, ou só consegue uma imitação fraca. O motivo é informado.

## Resumo

| Biblioteca | Para que serve | Sim | Não |
|---|---|---|---|
| gdi32.dll | Desenho 2D, fontes, regiões, impressão | 52 | 6 |
| gdiplus.dll | Bitmaps e transformações de imagem | 21 | 0 |
| user32.dll | Janelas, mensagens, mouse, teclado, área de transferência | 37 | 3 |
| kernel32.dll | Memória, arquivos, console, tempo, processos | 41 | 9 |
| advapi32.dll | Criptografia (MD5 + RC4) | 9 | 0 |
| winhttp.dll, wininet.dll | Downloads por HTTP | 13 | 0 |
| ws2_32.dll | Sockets TCP diretos | 1 | 9 |
| ole32.dll | COM, usado só para a voz sintetizada | 5 | 0 |
| shlwapi.dll | Conversão de cores | 2 | 0 |
| winmm.dll | Reprodução de sons | 1 | 0 |
| comdlg32.dll | Diálogo de impressão | 0 | 1 |
| **Total** | | **182** | **28** |

As quantidades cobrem as 210 funções em uso. As três chamadas de menu comentadas estão listadas no final.

Em linhas gerais, tudo o que desenha, lê entrada do usuário, mede tempo, toca som ou baixa dados por HTTP pode ser feito em um navegador. O que não pode é o que sai dos limites da página:

- outros processos e código nativo;
- o disco real e as unidades;
- sockets de rede diretos;
- mover ou minimizar a janela do navegador;
- impressão página a página.

## Funções que um navegador consegue fazer

### gdi32.dll — desenho (Canvas 2D)

| Função | Qtd. | Equivalente no navegador |
|---|---|---|
| BeginPath | 3 | `ctx.beginPath()` |
| BitBlt | 2 | `ctx.drawImage()` a partir de um `OffscreenCanvas` |
| CreateCompatibleBitmap | 1 | `OffscreenCanvas` |
| CreateCompatibleDC | 1 | `OffscreenCanvas.getContext('2d')` |
| CreateFontA | 1 | Texto de `ctx.font` |
| CreatePen | 1 | `ctx.strokeStyle` / `ctx.lineWidth` (objeto caneta emulado) |
| CreatePolygonRgn | 2 | `Path2D` |
| CreateRoundRectRgn | 1 | `Path2D.roundRect()` |
| CreateSolidBrush | 1 | `ctx.fillStyle` (objeto pincel emulado) |
| DeleteDC | 1 | Descartar a referência ao canvas (emulado) |
| DeleteObject | 7 | Descartar o identificador (emulado) |
| DPtoLP | 1 | Inversa de `ctx.getTransform()` |
| Ellipse | 2 | `ctx.ellipse()` |
| EndPath | 3 | Guardar o `Path2D` atual (emulado) |
| ExtSelectClipRgn | 5 | `ctx.clip(path)` com save/restore (combinação de regiões emulada) |
| GetCharABCWidthsA | 4 | `ctx.measureText()`; larguras ABC só aproximadas |
| GetCharacterPlacementA | 1 | `ctx.measureText()` por caractere |
| GetClipRgn | 1 | Acompanhar o caminho de recorte atual (emulado) |
| GetCurrentObject | 2 | Acompanhar a caneta/pincel/fonte selecionados (emulado) |
| GetDeviceCaps | 7 | `devicePixelRatio`, `screen`; assumir 96 DPI |
| GetOutlineTextMetricsA | 2 | Caixas delimitadoras da fonte em `measureText()`; aproximado |
| GetPixel | 1 | `ctx.getImageData()` |
| GetStockObject | 3 | Canetas/pincéis/fontes padrão embutidos (emulado) |
| GetTextExtentPoint32A | 2 | `ctx.measureText()` |
| GetTextMetricsA | 1 | Ascendente/descendente de `measureText()`; aproximado |
| LineTo | 2 | `ctx.lineTo()` + `stroke()` |
| LPtoDP | 3 | `ctx.getTransform()` |
| MoveToEx | 2 | `ctx.moveTo()` |
| PathToRegion | 3 | Guardar o `Path2D` como região |
| Polygon | 1 | `Path2D` + `fill()` / `stroke()` |
| PtInRegion | 3 | `ctx.isPointInPath()` |
| Rectangle | 2 | `ctx.rect()` |
| RestoreDC | 1 | `ctx.restore()` |
| RoundRect | 2 | `ctx.roundRect()` |
| SaveDC | 1 | `ctx.save()` |
| SelectClipRgn | 2 | `ctx.clip()` |
| SelectObject | 10 | Definir preenchimento/traço/fonte no contexto (emulado) |
| SetBkColor | 1 | Preencher um retângulo atrás do texto |
| SetBkMode | 2 | Se o fundo atrás do texto é preenchido ou não |
| SetGraphicsMode | 2 | O canvas está sempre no modo "avançado"; nada a fazer |
| SetMapMode | 3 | Escala com `ctx.setTransform()` |
| SetPixelV | 3 | `putImageData()` ou um `fillRect()` de 1×1 |
| SetPolyFillMode | 1 | `fill('evenodd' \| 'nonzero')` |
| SetTextCharacterExtra | 2 | `ctx.letterSpacing` (navegadores recentes) |
| SetTextColor | 2 | `ctx.fillStyle` para o texto |
| SetViewportExtEx | 2 | `ctx.setTransform()` |
| SetViewportOrgEx | 4 | `ctx.setTransform()` |
| SetWindowExtEx | 2 | `ctx.setTransform()` |
| SetWindowOrgEx | 2 | `ctx.setTransform()` |
| TextOutA | 1 | `ctx.fillText()` |
| AddFontMemResourceEx | 1 | `new FontFace(nome, arrayBuffer)` + `document.fonts.add()` |
| RemoveFontMemResourceEx | 1 | `document.fonts.delete()` |

### gdiplus.dll — bitmaps

| Função | Qtd. | Equivalente no navegador |
|---|---|---|
| GdiplusStartup | 1 | Nada a fazer |
| GdiplusShutdown | 1 | Nada a fazer |
| GdipBitmapLockBits | 1 | `getImageData()` |
| GdipBitmapUnlockBits | 1 | `putImageData()` |
| GdipCloneBitmapAreaI | 1 | `drawImage()` de um sub-retângulo |
| GdipCreateBitmapFromScan0 | 3 | `new ImageData()` / `OffscreenCanvas` |
| GdipCreateBitmapFromStream | 1 | `createImageBitmap(blob)` (decodifica PNG/JPEG/BMP/GIF) |
| GdipCreateFromHDC | 1 | O contexto do canvas |
| GdipCreateImageAttributes | 1 | Emulado |
| GdipDeleteGraphics | 4 | Emulado |
| GdipDisposeImage | 2 | `ImageBitmap.close()` |
| GdipDisposeImageAttributes | 1 | Emulado |
| GdipDrawImageRectRectI | 3 | `ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)` |
| GdipGetDC | 1 | O contexto do canvas |
| GdipGetImageGraphicsContext | 3 | `OffscreenCanvas.getContext('2d')` |
| GdipGetImageHeight | 1 | `.height` |
| GdipGetImageWidth | 1 | `.width` |
| GdipImageRotateFlip | 4 | Desenhar com `rotate()` / `scale(-1, 1)` |
| GdipReleaseDC | 1 | Emulado |
| GdipSetImageAttributesColorMatrix | 1 | Laço por pixel sobre `ImageData` |
| GdipSetPageUnit | 1 | Fator de escala (emulado) |

### user32.dll — janelas, entrada, área de transferência

| Função | Qtd. | Equivalente no navegador |
|---|---|---|
| RegisterClassExA | 1 | Emulado; a página tem uma única superfície de desenho |
| CreateWindowExA | 1 | Um elemento `<canvas>` |
| DefWindowProcA | 1 | Tratamento padrão emulado |
| DestroyWindow | 1 | Remover o canvas / encerrar o programa |
| GetDC | 1 | `canvas.getContext('2d')` |
| BeginPaint | 1 | Início de um quadro (emulado) |
| EndPaint | 1 | Fim de um quadro (emulado) |
| ValidateRect | 1 | Nada a fazer |
| GetMessageA | 2 | Aguardar o próximo evento do DOM na fila (fila emulada) |
| PeekMessageA | 1 | Consultar a fila sem esperar |
| TranslateMessage | 2 | Converter `keydown` em caractere com `KeyboardEvent.key` |
| DispatchMessageA | 2 | Chamar o tratador (emulado) |
| PostMessageA | 2 | Colocar na fila |
| PostQuitMessage | 1 | Encerrar o laço do programa |
| GetWindowRect | 2 | `canvas.getBoundingClientRect()` |
| GetForegroundWindow | 1 | `document.hasFocus()` (só responde "é a nossa?") |
| DisableProcessWindowsGhosting | 1 | Nada a fazer |
| GetCursorPos | 1 | Última posição de `pointermove` (só sobre a página) |
| ScreenToClient | 1 | Subtrair o deslocamento do canvas |
| CreateCursor | 3 | CSS `cursor: url(data:…)` montado a partir do bitmap |
| DestroyCursor | 3 | Emulado |
| SetCursor | 1 | `canvas.style.cursor` |
| ShowCursor | 2 | `cursor: none` |
| GetKeyState | 2 | Acompanhar `keydown`/`keyup` (só enquanto a página tem o foco) |
| GetAsyncKeyState | 1 | O mesmo acompanhamento |
| MapVirtualKeyA | 1 | Tabela dos códigos de tecla virtual |
| SetFocus | 1 | `element.focus()` |
| DrawFocusRect | 1 | `strokeRect()` tracejado |
| GetSystemMetrics | 3 | `screen.width/height`, `innerWidth/innerHeight`; os demais assumidos |
| MessageBoxA | 1 | `alert()` / `confirm()`, ou uma caixa de diálogo na página |
| MessageBeep | 2 | Tom curto com Web Audio |
| OpenClipboard, CloseClipboard, EmptyClipboard, IsClipboardFormatAvailable | 2, 3, 1, 1 | Emulados em torno da Clipboard API assíncrona |
| GetClipboardData, SetClipboardData | 1, 1 | `navigator.clipboard.readText()` / `writeText()`; assíncronos, e a leitura exige permissão ou um gesto do usuário |

### kernel32.dll — memória, tempo, console, arquivos

| Função | Qtd. | Equivalente no navegador |
|---|---|---|
| MulDiv | 2 | `Math.round(a * b / c)`, `-1` quando `c` é 0 |
| GetTickCount | 1 | `performance.now()` |
| Sleep | 1 | `await new Promise(r => setTimeout(r, ms))` |
| GetLocalTime | 1 | `new Date()` |
| FileTimeToSystemTime | 1 | Aritmética de datas (intervalos de 100 ns desde 1601) |
| Beep | 1 | Oscilador Web Audio na frequência e duração pedidas |
| GetLastError | 2 | Último código de erro emulado |
| GetCommandLineA | 1 | A query string da URL da página (emulado) |
| GetEnvironmentVariableA | 1 | Tabela emulada |
| GetTempPathA | 1 | Um caminho virtual fixo |
| GetModuleFileNameA | 1 | Um caminho virtual fixo |
| GetProcessHeap, HeapAlloc, HeapReAlloc, HeapFree | 1, 1, 1, 1 | Heap emulado (objetos JavaScript ou um único `ArrayBuffer`) |
| GlobalAlloc, GlobalLock, GlobalUnlock, GlobalFree | 2, 4, 4, 2 | Heap emulado |
| CloseHandle | 7 | Tabela de identificadores emulada |
| AllocConsole, FreeConsole, GetStdHandle, GetConsoleMode, SetConsoleOutputCP | 1, 1, 4, 1, 2 | Um console na página (a função de saída do interpretador) |
| CreateFileA | 4 | Sistema de arquivos virtual isolado: Origin Private File System (todos os navegadores modernos), ou uma pasta escolhida pelo usuário com a File System Access API (só Chromium). Nunca o `C:\` real |
| ReadFile, WriteFile, SetFilePointer, GetFileSize | 4, 5, 2, 2 | O mesmo sistema de arquivos virtual; leituras e escritas de console vão para o console da página |
| DeleteFileA, CopyFileA, MoveFileA | 1, 1, 1 | O mesmo sistema de arquivos virtual |
| CreateDirectoryA, RemoveDirectoryA | 1, 1 | O mesmo sistema de arquivos virtual |
| FindFirstFileA, FindNextFileA, FindClose | 1, 1, 1 | Listagem de diretório do sistema de arquivos virtual |
| GetFileAttributesA, GetFileAttributesExA | 3, 1 | Existência / se é pasta / tamanho / data, pelo sistema de arquivos virtual |
| SetFileAttributesA | 1 | Só o atributo de somente leitura, guardado pelo interpretador (emulado) |

### Outras bibliotecas

| Biblioteca | Função | Qtd. | Equivalente no navegador |
|---|---|---|---|
| advapi32.dll | CryptAcquireContextA, CryptReleaseContext | 1, 1 | Sessão emulada |
| advapi32.dll | CryptCreateHash, CryptHashData, CryptDestroyHash | 1, 1, 1 | MD5 em JavaScript puro. A Web Crypto não tem MD5 |
| advapi32.dll | CryptDeriveKey, CryptEncrypt, CryptDecrypt, CryptDestroyKey | 1, 1, 1, 1 | RC4 em JavaScript puro (a Web Crypto não tem RC4). A derivação de chave precisa ser idêntica, byte a byte, à da CryptoAPI, senão arquivos cifrados pelo original não serão decifrados |
| winhttp.dll | WinHttpOpen, WinHttpConnect, WinHttpOpenRequest, WinHttpSendRequest, WinHttpReceiveResponse, WinHttpQueryDataAvailable, WinHttpReadData, WinHttpCloseHandle | 1, 1, 1, 1, 1, 1, 1, 3 | `fetch()`. Só com servidores que permitem requisições de outras origens (CORS) |
| wininet.dll | InternetOpenA, InternetOpenUrlA, InternetReadFile, InternetCloseHandle | 1, 1, 1, 3 | `fetch()`, com o mesmo limite de CORS |
| wininet.dll | InternetCrackUrlA | 1 | `new URL()` |
| ws2_32.dll | inet_ntoa | 1 | Formatar quatro bytes como `a.b.c.d` |
| ole32.dll | CoInitializeEx, CoUninitialize | 1, 1 | Nada a fazer |
| ole32.dll | CLSIDFromString | 1 | Interpretar o texto do GUID |
| ole32.dll | CoCreateInstance | 1 | Só é usada para criar a voz da SAPI (`CLSID_SpVoice`). Usar `speechSynthesis` / `SpeechSynthesisUtterance` |
| ole32.dll | CreateStreamOnHGlobal | 1 | Um `Blob` sobre os bytes (alimenta a decodificação de imagens) |
| shlwapi.dll | ColorHLSToRGB, ColorRGBToHLS | 1, 1 | Aritmética simples |
| winmm.dll | PlaySound | 4 | Decodificar os bytes WAV com `AudioContext.decodeAudioData()` e tocar. Exige um gesto do usuário antes do primeiro som |

## Funções que um navegador não consegue fazer

| Biblioteca | Função | Qtd. | Por que não |
|---|---|---|---|
| kernel32.dll | CreateProcessA | 1 | Uma página não pode iniciar programas |
| kernel32.dll | TerminateProcess | 1 | Idem |
| kernel32.dll | WaitForSingleObject | 1 | Espera por um identificador de processo ou de thread criado pelas duas chamadas acima |
| kernel32.dll | CreateThread | 1 | Web Workers existem, mas não compartilham a memória e os objetos do interpretador. Uma thread que execute uma rotina do mesmo programa exigiria rodar o interpretador dentro do worker, com o estado copiado |
| kernel32.dll | LoadLibraryA | 2 | Não há DLLs nativas em um navegador |
| kernel32.dll | GetProcAddress | 3 | Idem |
| kernel32.dll | GetModuleHandleA | 1 | Idem |
| kernel32.dll | GetDriveTypeA | 1 | Páginas não enxergam unidades de disco; daria para simular uma resposta fixa |
| kernel32.dll | GetVolumeInformationA | 1 | Idem |
| kernel32.dll | CreateFileA, ReadFile, WriteFile, … em caminhos reais | (não contadas) | Estão como "sim" acima, para um sistema de arquivos isolado. Ler ou gravar caminhos reais quaisquer, como `C:\Windows\…`, é impossível. Os programas explorador de arquivos e editor de código só enxergariam o espaço isolado ou uma pasta escolhida pelo usuário |
| user32.dll | ShowWindow | 5 | Páginas não podem minimizar, maximizar ou restaurar a janela do navegador |
| user32.dll | MoveWindow | 2 | Páginas não podem mover nem redimensionar a janela do navegador (`window.moveTo` só funciona em janelas que elas mesmas abriram) |
| user32.dll | ClipCursor | 1 | A Pointer Lock captura o mouse, mas não consegue confiná-lo a um retângulo |
| ws2_32.dll | WSAStartup, WSACleanup, WSAGetLastError | 1, 1, 1 | Só servem junto com sockets, veja abaixo |
| ws2_32.dll | socket, connect, send, recv, setsockopt, closesocket | 1, 1, 1, 1, 2, 1 | Não há TCP direto a partir de uma página. WebSocket e WebTransport só falam com servidores feitos para eles; a Direct Sockets API se limita a "isolated web apps" instalados |
| gdi32.dll | StartDocA, StartPage, EndPage, EndDoc, ResetDCA | 1, 1, 1, 1, 1 | Imprimir em um navegador é `window.print()` da página. Não há controle página a página pelo código, embora uma folha de estilos de impressão possa imitá-lo |
| gdi32.dll | GetFontData | 2 | Páginas não podem ler os bytes das fontes instaladas. A Local Font Access (só Chromium, com permissão) é o mais próximo |
| comdlg32.dll | PrintDlgExA | 1 | Não há diálogo de escolha de impressora; `window.print()` mostra o do próprio navegador |

Dois outros casos não são chamadas a `Processe`, mas se comportam da mesma forma:

- **`Decodifique $…`:** insere código de máquina x86 diretamente no programa (por exemplo, `Decodifique $C7C001000000. \ mov eax,1`). Um navegador não executa código x86. Cada uso precisaria de um substituto escrito à mão.
- **A forma indireta `Processe <ponteiro> …`:** chama por meio de um ponteiro de função. Só funciona quando o ponteiro aponta para uma rotina do próprio programa, não para código nativo.

## Chamadas comentadas

Estas só aparecem atrás de `\` em O Ambiente de Trabalho.pop. Menus podem ser imitados com elementos HTML.

| Biblioteca | Função |
|---|---|
| user32.dll | CreateMenu, AppendMenu, SetMenu |
