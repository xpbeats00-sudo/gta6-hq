; GTA 6 HQ: the uninstaller's own "are you sure" screen, in place of Windows' plain message box.
; Included by gta6-hq.iss for the build that carries the game's artwork (the banner,
; installer\uninstall-art.png, is installed beside the app and drawn by scripts/make_loading_art.py).
;
; Inno Setup always asks its own question after InitializeUninstall, so when the reader chooses
; Uninstall here, this run steps aside and starts the uninstaller again with /SILENT: that run asks
; nothing and shows only its progress window. A quiet run (an update, /SILENT, /VERYSILENT) never
; sees this screen.

[Code]
function AskToLeave(): Boolean;
var
  Form: TSetupForm;
  Art: TBitmapImage;
  Body: TNewStaticText;
  Keep, Leave: TNewButton;
  Picture: String;
  Pad, ArtH, BtnW, BtnH: Integer;
begin
  Form := CreateCustomForm(ScaleX(640), ScaleY(400), False, True);
  try
    Form.Caption := 'Uninstall GTA 6 HQ';
    Pad := ScaleX(28);
    ArtH := ScaleY(250);
    BtnW := ScaleX(150);
    BtnH := ScaleY(32);

    Art := TBitmapImage.Create(Form);
    Art.Parent := Form;
    Art.Left := 0;
    Art.Top := 0;
    Art.Width := Form.ClientWidth;
    Art.Height := ArtH;
    Art.Stretch := True;
    Picture := ExpandConstant('{app}\uninstall-art.png');
    if FileExists(Picture) then
      Art.PngImage.LoadFromFile(Picture);

    Body := TNewStaticText.Create(Form);
    Body.Parent := Form;
    Body.AutoSize := False;
    Body.WordWrap := True;
    Body.Left := Pad;
    Body.Top := ArtH + ScaleY(18);
    Body.Width := Form.ClientWidth - 2 * Pad;
    Body.Height := ScaleY(56);
    Body.Caption := 'This removes GTA 6 HQ and its map cache from this computer. Your progress, ' +
      'favourites and settings stay in ' + ExpandConstant('{userappdata}') + '\GTA6HQ, ' +
      'so they are all still there if you install it again.';

    Keep := TNewButton.Create(Form);
    Keep.Parent := Form;
    Keep.Caption := 'Keep GTA 6 HQ';
    Keep.Width := BtnW;
    Keep.Height := BtnH;
    Keep.Left := Form.ClientWidth - Pad - BtnW;
    Keep.Top := Form.ClientHeight - Pad - BtnH + ScaleY(6);
    Keep.ModalResult := mrCancel;
    Keep.Cancel := True;
    Keep.Default := True;

    Leave := TNewButton.Create(Form);
    Leave.Parent := Form;
    Leave.Caption := 'Uninstall';
    Leave.Width := BtnW;
    Leave.Height := BtnH;
    Leave.Left := Keep.Left - ScaleX(10) - BtnW;
    Leave.Top := Keep.Top;
    Leave.ModalResult := mrOk;

    Form.ActiveControl := Keep;
    Result := Form.ShowModal() = mrOk;
  finally
    Form.Free();
  end;
end;

function InitializeUninstall(): Boolean;
var
  Code: Integer;
begin
  Result := True;
  if UninstallSilent() then
    Exit;
  if not AskToLeave() then begin
    Result := False;
    Exit;
  end;
  { Start the uninstaller again, quietly, once this run has closed (the short wait). If that cannot
    be started, carry on here instead: Windows' box then asks once more, but it still works. }
  if Exec(ExpandConstant('{cmd}'), '/C ping -n 2 127.0.0.1 >NUL & start "" "' +
      ExpandConstant('{uninstallexe}') + '" /SILENT', '', SW_HIDE, ewNoWait, Code) then
    Result := False;
end;
