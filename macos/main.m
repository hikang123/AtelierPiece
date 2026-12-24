#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

@interface AtelierApp : NSObject <NSApplicationDelegate, WKNavigationDelegate>
@property(strong) NSWindow *window;
@property(strong) WKWebView *webView;
@end

@implementation AtelierApp
- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    NSMenu *bar = [NSMenu new];
    NSMenuItem *item = [bar addItemWithTitle:@"" action:nil keyEquivalent:@""];
    NSMenu *menu = [[NSMenu alloc] initWithTitle:@"Atelier Piece"];
    [menu addItemWithTitle:@"Atelier Piece 정보" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [menu addItem:[NSMenuItem separatorItem]];
    [menu addItemWithTitle:@"가리기" action:@selector(hide:) keyEquivalent:@"h"];
    [menu addItemWithTitle:@"Atelier Piece 종료" action:@selector(terminate:) keyEquivalent:@"q"];
    item.submenu = menu;

    NSMenu *view = [[NSMenu alloc] initWithTitle:@"보기"];
    [bar addItemWithTitle:@"보기" action:nil keyEquivalent:@""].submenu = view;
    [view addItemWithTitle:@"최소화" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [view addItemWithTitle:@"창 닫기" action:@selector(performClose:) keyEquivalent:@"w"];
    NSMenuItem *full = [view addItemWithTitle:@"전체 화면 전환" action:@selector(toggleFullScreen:) keyEquivalent:@"f"];
    full.keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagControl;
    NSApp.mainMenu = bar;

    NSRect screen = NSScreen.mainScreen.visibleFrame;
    NSRect rect = NSMakeRect(0, 0, MIN(1340, screen.size.width * 0.92), MIN(900, screen.size.height * 0.92));
    self.window = [[NSWindow alloc]
        initWithContentRect:rect
                  styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                            NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable
                    backing:NSBackingStoreBuffered
                      defer:NO];
    self.window.title = @"Atelier Piece · 지중해 아틀리에";
    self.window.appearance = [NSAppearance appearanceNamed:NSAppearanceNameAqua];
    self.window.backgroundColor = [NSColor colorWithRed:0.97 green:0.95 blue:0.91 alpha:1.0];
    self.window.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary;
    self.window.contentMinSize = NSMakeSize(760, 580);
    self.window.releasedWhenClosed = NO;

    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    self.webView = [[WKWebView alloc] initWithFrame:rect configuration:config];
    self.webView.navigationDelegate = self;
    self.window.contentView = self.webView;
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];

    NSURL *file = [NSBundle.mainBundle URLForResource:@"AtelierPiece" withExtension:@"html"];
    [self.webView loadFileURL:file allowingReadAccessToURL:file];
}

- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decision {
    NSURL *file = [NSBundle.mainBundle URLForResource:@"AtelierPiece" withExtension:@"html"];
    decision([action.request.URL isEqual:file] ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)view {
    [view reload];
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {
    return YES;
}
@end

int main(void) {
    @autoreleasepool {
        NSApplication *app = NSApplication.sharedApplication;
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        __attribute__((objc_precise_lifetime)) AtelierApp *delegate = [AtelierApp new];
        app.delegate = delegate;
        [app run];
    }
    return 0;
}
