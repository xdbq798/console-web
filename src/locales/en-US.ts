const settingDrawer = {
  'preview.editor.title': 'Code Editor',
  'preview.editor.language': 'Programming language',
  'preview.editor.loading': 'Loading editor…',
  'preview.editor.loadFailed': 'Failed to load editor',
  'preview.editor.loadError':
    'Unable to load editor resources. Check your connection and retry.',
  'preview.editor.fullscreen': 'Full screen',
  'preview.editor.exitFullscreen': 'Exit full screen',
  'preview.editor.fullscreenError':
    'Unable to change full screen mode. Retry or check browser support.',
  'preview.pdf.title': 'PDF Preview',
  'preview.pdf.loading': 'Loading PDF…',
  'preview.pdf.pageLoading': 'Rendering page…',
  'preview.pdf.documentError':
    'Unable to load the PDF. Check the link, access permissions or whether the file is corrupted.',
  'preview.pdf.pageError': 'This page could not be displayed. Please retry.',
  'preview.pdf.previousPage': 'Previous page',
  'preview.pdf.nextPage': 'Next page',
  'preview.pdf.pageNumber': 'Page number',
  'preview.pdf.pageCount': '/ {{total}} pages',
  'preview.pdf.goToPage': 'Go',
  'preview.pdf.zoomOut': 'Zoom out',
  'preview.pdf.zoomIn': 'Zoom in',
  'preview.pdf.fitWidth': 'Fit width',
  'preview.ppt.title': 'PPT Preview',
  'preview.word.title': 'Word Preview',
  'preview.excel.title': 'Excel Preview',
  'preview.ppt.description':
    'Preview .pptx slides with text, images and basic charts. Convert older .ppt files to .pptx first. Animations and complex effects may differ from PowerPoint.',
  'preview.word.description':
    'Preview .docx pages, tables, images, headers and footers. Convert older .doc files to .docx first. Complex layouts may differ from Word.',
  'preview.excel.description':
    'Preview .xlsx and .xls workbooks. XLSX supports charts, rich text, complete hyperlinks and text wrapping. Select a cell to see its full content. Formulas display saved results without recalculation or macro execution.',
  'preview.excel.cellValue': 'Full cell content',
  'preview.excel.selectCell': 'Select a cell',
  'preview.excel.unsupportedChart': 'This chart type is not supported yet',
  'preview.upload': 'Click to choose a file or drag it here',
  'preview.uploadHint':
    'Supports {{formats}}, up to 50 MB. Local files are parsed in your browser.',
  'preview.invalidFormat': 'Choose a file in {{formats}} format',
  'preview.tooLarge': 'The file exceeds 50 MB. Please choose a smaller file.',
  'preview.emptyFile': 'The file is empty. Please choose another file.',
  'preview.networkError':
    'The link did not return a document. Check its address, access permissions and CORS settings.',
  'preview.renderError':
    'Unable to parse the document. Check that its format is correct and it is neither corrupted nor encrypted.',
  'preview.urlPlaceholder': 'Enter a document URL (CORS access required)',
  'preview.openLink': 'Preview URL',
  'preview.invalidUrl': 'Enter a valid HTTP / HTTPS document URL',
  'preview.noFile': 'No file selected',
  'preview.example': 'Load example',
  'preview.download': 'Download file',
  'preview.clear': 'Clear',
  'preview.loading': 'Loading and parsing document…',
  'preview.empty': 'Choose a file or load an example to start',
  'preview.loadFailed': 'Document preview failed',
  'chat.title': 'AI Chat',
  'chat.new': 'New chat',
  'chat.empty': 'Ask a question to start chatting with AI',
  'chat.placeholder': 'Enter your question',
  'chat.hint':
    'Enter to send, Shift + Enter for a new line. AI answers may be inaccurate.',
  'chat.send': 'Send',
  'chat.stop': 'Stop generating',
  'chat.generating': 'Replying…',
  'chat.stopped': 'Generation stopped',
  'chat.interrupted': 'Generation failed. You can send the question again.',
  'chat.failure': 'Failed to send. Please retry.',
  'chat.truncated':
    'The reply reached its length limit. You can ask a follow-up.',
  'chat.filtered':
    'The service cannot answer this question. Please rephrase it.',
  'chat.copyCode': 'Copy code',
  'permissions.forbidden': 'Your account does not have access to this page',
  'menu.login': 'Login',
  'pages.test.title': 'Test',
  'setting.saved': 'Settings saved',
  'setting.appearance': 'Appearance',
  'setting.themeMode': 'Theme mode',
  'setting.themeLight': 'Light',
  'setting.themeDark': 'Dark',
  'setting.tableSize': 'Table density',
  'setting.sizeLarge': 'Large',
  'setting.sizeMiddle': 'Middle',
  'setting.sizeSmall': 'Small',
  'setting.tableSizeHint': 'Affects row height of list tables',
  'setting.general': 'General',
  'setting.about': 'About',
  'setting.appName': 'Console Admin',
  'setting.appDesc': 'Admin console built with React + Ant Design',
  'setting.env': 'Environment',
  'setting.currentUser': 'Current user',
  'setting.capabilities': 'Capabilities',
  'setting.noCapabilities': 'No capabilities assigned',
  'pages.user.detailTitle': 'User Details',
  'app.copyright.produced': 'Built with Ant Design Proview',
  'layout.header.user.center': 'User Center',
  'layout.header.user.setting': 'User Setting',
  'layout.header.user.logout': 'Logout',
  'layout.header.logout.success': 'Logout Successful',
  // Personal center and settings
  'account.active': 'Active',
  'account.inactive': 'Inactive',
  'account.editProfile': 'Edit profile',
  'account.basicInfo': 'Basic information',
  'account.id': 'User ID',
  'account.description': 'Bio',
  'account.noDescription': 'No bio added yet',
  'account.roles': 'Assigned roles',
  'account.noRoles': 'No roles assigned',
  'account.permissions': 'Permissions',
  'account.noPermissions': 'No permissions assigned',
  'account.loadFailure': 'Failed to load your profile. Please retry.',
  'account.basicSettings': 'Basic settings',
  'account.preferences': 'Preferences',
  'account.nameRequired': 'Enter a name containing non-space characters',
  'account.nameMaxLength': 'Name cannot exceed 100 characters',
  'account.namePlaceholder': 'Enter your name',
  'account.emailHint':
    'Your email is used to sign in and cannot be changed here.',
  'account.descriptionMaxLength': 'Bio cannot exceed 128 characters',
  'account.descriptionPlaceholder': 'Tell us about yourself',
  'account.theme': 'Theme',
  'account.light': 'Light',
  'account.dark': 'Dark',
  'account.preferencesHint':
    'Preferences take effect when saved and are kept for your next visit.',
  'account.profileSaved': 'Profile saved',
  'account.preferencesSaved': 'Preferences saved',
  'account.saveFailure': 'Failed to save. Please retry.',
  // 错误页
  'pages.error.title': 'Oops!',
  'pages.error.description': 'Sorry, an unexpected error has occurred.',
  // 登录页
  'pages.login.title': 'Console System',
  'pages.login.description':
    'Backend management system with a focus on user and permission management and group affairs.',
  'pages.login.accountLogin.tab': 'Account Login',
  'pages.login.accountLogin.errorMessage':
    'Incorrect email/password(admin@example.com/password123)',
  'pages.login.failure': 'Login failed, please try again!',
  'pages.login.success': 'Login successful!',
  'pages.login.email.placeholder': 'Email: admin@example.com',
  'pages.login.email.required': 'Please input your email!',
  'pages.login.password.placeholder': 'Password: password123',
  'pages.login.password.required': 'Please input your password!',
  'pages.login.phoneLogin.tab': 'Phone Login',
  'pages.login.phoneLogin.errorMessage': 'Verification Code Error',
  'pages.login.phoneNumber.placeholder': 'Phone Number',
  'pages.login.phoneNumber.required': 'Please input your phone number!',
  'pages.login.phoneNumber.invalid': 'Phone number is invalid!',
  'pages.login.captcha.placeholder': 'Verification Code',
  'pages.login.captcha.required': 'Please input verification code!',
  'pages.login.phoneLogin.getVerificationCode': 'Get Code',
  'pages.getCaptchaSecondText': 'sec(s)',
  'pages.login.rememberMe': 'Remember me',
  'pages.login.forgotPassword': 'Forgot Password ?',
  'pages.login.submit': 'Login',
  'pages.login.loginWith': 'Login with :',
  'pages.login.registerAccount': 'Register Account',
  // 权限列表页面
  'pages.permission.title': 'Permission List',
  'pages.permission.keyword': 'Keyword',
  'pages.permission.keyword.placeholder':
    'Enter permission code, name or description',
  'pages.permission.name': 'Permission Code',
  'pages.permission.loadFailure': 'Failed to load permissions. Please retry.',
  'pages.permission.total': '{{start}}-{{end}} of {{total}}',
  'pages.permission.view': 'View',
  'pages.permission.createTitle': 'Create Permission',
  'pages.permission.editTitle': 'Edit Permission',
  'pages.permission.detailTitle': 'Permission Details',
  'pages.permission.namePlaceholder': 'For example, api:user:get or menu:user',
  'pages.permission.nameRequired': 'Enter a permission code',
  'pages.permission.nameMaxLength':
    'Permission code cannot exceed 128 characters',
  'pages.permission.displayNameRequired': 'Enter a display name',
  'pages.permission.displayNameMaxLength':
    'Display name cannot exceed 256 characters',
  'pages.permission.editableHint':
    'Disabling this option prevents future edits. Check it before saving.',
  'pages.permission.notEditable':
    'This permission is no longer editable. The list was refreshed.',
  'pages.permission.createSuccess': 'Permission created successfully',
  'pages.permission.updateSuccess': 'Permission updated successfully',
  'pages.permission.deleteSuccess': 'Permission deleted successfully',
  'pages.permission.saveFailure':
    'Failed to save the permission. Please check and retry.',
  'pages.permission.deleteConfirm': 'Delete this permission?',
  'pages.permission.deleteDescription':
    'Permission "{{name}}" can only be deleted when no roles reference it.',
  'pages.permission.roleCount': 'Linked roles',
  'pages.permission.notDeletable':
    'This permission is protected and cannot be deleted',
  'pages.permission.inUse':
    '{{count}} roles reference this permission. Remove the assignments first.',
  'pages.permission.viewRolesRequiresPermission':
    'Viewing linked roles requires role read or permission assignment access',
  'pages.permission.linkedRolesTitle': 'Linked roles: {{name}}',
  'pages.permission.linkedRolesTotal': '{{count}} linked roles',
  'pages.permission.unlinkHint':
    'Open each role’s permission settings, deselect this permission and save. Delete it after all assignments are removed. Protected roles remain protected.',
  // 404 页面
  'pages.uploadDemo.title': 'Resumable Upload Demo',
  'pages.notfound.404.title': '404 Page Not Found',
  'pages.notfound.404.subTitle': 'Sorry, the page you visited does not exist',
  // 复制组件
  'com.copyableText.copySuccess': 'Copied',
  'com.copyableText.clickToCopy': 'Click To Copy',
  // 通用查询表单组件
  'com.query.form.search': 'Search',
  'com.query.form.reset': 'Reset',
  'com.query.form.expand': 'Expand search filters',
  'com.query.form.collapse': 'Collapse search filters',
  'com.query.form.all': 'All',
  'com.query.form.inputPlaceholder': 'Enter {{label}}',
  // 表格组件
  'com.table.card.create': 'Create',
  'com.table.card.refresh': 'Refresh',
  'com.table.card.columnSetting': 'Col Set',
  'com.table.card.columnReset': 'Col Reset',
  'com.table.card.columnFixed.left': 'Fixed In First',
  'com.table.card.columnFixed.right': 'Fixed In Last',
  'com.table.large': 'Large',
  'com.table.middle': 'Middle',
  'com.table.small': 'Small',
  // 角色管理列表
  'pages.role.title': 'Role List',
  'pages.role.id': 'Role ID',
  'pages.role.name': 'Role Identifier',
  'pages.role.active': 'Active',
  'pages.role.inactive': 'Inactive',
  'pages.role.empty': 'No roles found',
  'pages.role.loadFailed': 'Failed to load roles',
  'pages.role.total': '{{start}}-{{end}} of {{total}} roles',
  'pages.role.create': 'Create Role',
  'pages.role.detail': 'Role Details',
  'pages.role.createSuccess': 'Role created successfully',
  'pages.role.updateSuccess': 'Role updated successfully',
  'pages.role.deleteSuccess': 'Role deleted successfully',
  'pages.role.operationFailed': 'Role operation failed',
  'pages.role.nameExists':
    'Role identifier already exists. Choose another identifier.',
  'pages.role.notFound': 'Role not found. Refresh the list.',
  'pages.role.cannotEdit': 'This role is protected and cannot be edited.',
  'pages.role.cannotDelete': 'This role is protected and cannot be deleted.',
  'pages.role.nameImmutable':
    'The role identifier cannot be changed after creation.',
  'pages.role.nameRequired':
    'Enter a role identifier containing non-space characters.',
  'pages.role.nameMaxLength': 'Role identifier must be at most 64 characters.',
  'pages.role.displayNameRequired':
    'Enter a display name containing non-space characters.',
  'pages.role.displayNameMaxLength':
    'Display name must be at most 128 characters.',
  'pages.role.deleteConfirm': 'Delete role "{{name}}"?',
  'pages.role.deleteDescription':
    'Only roles with no linked users can be deleted. The role’s permission settings will be removed.',
  'pages.role.userCount': 'Linked users',
  'pages.role.inUse':
    '{{count}} users have this role. Remove the assignments first.',
  'pages.role.viewUsersRequiresPermission':
    'Viewing linked users requires user read or role assignment access',
  'pages.role.linkedUsersTitle': 'Linked users: {{name}}',
  'pages.role.linkedUsersTotal': '{{count}} linked users',
  'pages.role.linkedUserName': 'User name',
  'pages.role.setUserRoles': 'Set roles',
  'pages.role.unlinkHint':
    'Assign suitable replacement roles to users, then deselect this role and save. Delete it after all assignments are removed. Current accounts, protected accounts and base roles retain their existing protections.',
  'pages.role.permissions': 'Permissions',
  'pages.role.permissionsTitle': 'Permissions for "{{name}}"',
  'pages.role.permissionsHint':
    'Select permissions to grant and deselect them to remove associations. Changes take effect when saved.',
  'pages.role.permissionsProtected':
    'This role is protected. You can only view its assigned permissions.',
  'pages.role.permissionsReadOnly':
    'This role exceeds your grant scope or you lack role assignment permission. Assigned permissions are read only.',
  'pages.role.permissionsLoadFailed': 'Failed to load role permissions. Retry.',
  'pages.role.permissionsSaveFailed': 'Failed to save role permissions',
  'pages.role.permissionsSaveSuccess': 'Role permissions updated',
  'pages.role.permissionsRefreshFailed':
    'Permissions were saved, but your profile could not be refreshed. Reload the page to update available actions.',
  'pages.role.permissionNotFound':
    'Some permissions no longer exist. Close and reopen this dialog.',
  'pages.role.permissionsConflict':
    'Permissions have changed. Reopen this dialog and retry.',
  'pages.role.permissionsSelected':
    '{{count}} selected / {{total}} permissions',
  'pages.role.permissionsClear': 'Clear Selection',
  'pages.role.permissionsEmptyHint':
    'No permissions are selected. Saving removes all permission associations for this role.',
  'pages.role.permissionsSearch': 'Search permission code, name or description',
  'pages.role.permissionsEmpty': 'No matching permissions',

  // Role data scope (row-level data permissions)
  'pages.role.dataScope': 'Data Scope',
  'pages.role.scopeTitle': 'Data scope for "{{name}}"',
  'pages.role.scopeHint':
    'The data scope determines which business data rows users of this role can see (isolated by department). Functional permissions control API access and are independent. Changes take effect immediately.',
  'pages.role.scopeProtected':
    'This role is protected. Its data scope cannot be changed.',
  'pages.role.scopeEscalation':
    'Cannot set a data scope broader than your own.',
  'pages.role.scopeRequired': 'Please select a data scope',
  'pages.role.scopeLoadFailed': 'Failed to load role data scope. Retry.',
  'pages.role.scopeSaveFailed': 'Failed to save role data scope',
  'pages.role.scopeSaveSuccess': 'Role data scope updated',
  'pages.role.scopeDeptNotFound':
    'Some departments no longer exist. Please select again.',
  'pages.role.scopeSelf': 'Own data only',
  'pages.role.scopeDept': 'Current department data',
  'pages.role.scopeDeptAndChild': 'Department and sub-department data',
  'pages.role.scopeCustom': 'Custom department data',
  'pages.role.scopeAll': 'All data',
  'pages.role.scopeDeptIds': 'Authorized departments',
  'pages.role.scopeDeptPlaceholder': 'Select departments visible to this role',
  'pages.role.scopeCustomRequiresDept':
    'Custom scope requires at least one department',
  'pages.role.scopeDeptSelected': '{{count}} departments selected',
  'pages.role.scopeDeptLoadHint':
    'Failed to load the department tree. Contact an administrator or retry later.',

  // Department management page (data permission organization)
  'pages.department.title': 'Departments',
  'pages.department.createRoot': 'New Root Department',
  'pages.department.createTitle': 'New root department',
  'pages.department.createChildTitle': 'New department under "{{parent}}"',
  'pages.department.editTitle': 'Edit department',
  'pages.department.addChild': 'Add sub-department',
  'pages.department.parentLabel': 'Parent department: {{parent}}',
  'pages.department.moveHint':
    'Changing the parent moves the whole subtree and updates hierarchy paths. Historical data keeps its fixed ownership when users are reassigned.',
  'pages.department.name': 'Department name',
  'pages.department.namePlaceholder': 'Enter department name',
  'pages.department.nameRequired':
    'Department name is required and cannot be blank.',
  'pages.department.nameMaxLength':
    'Department name must be at most 100 characters.',
  'pages.department.userCount': '{{count}} users',
  'pages.department.notFound': 'Department not found. Refresh and retry.',
  'pages.department.parentNotFound':
    'Parent department not found. Refresh and retry.',
  'pages.department.cannotEdit':
    'This department is protected and cannot be edited.',
  'pages.department.cannotDelete':
    'This department is protected and cannot be deleted.',
  'pages.department.cannotMoveUnderSelf':
    'Cannot move a department under itself or its descendants.',
  'pages.department.hasChildren':
    'This department has sub-departments. Handle them first.',
  'pages.department.hasUsers':
    '{{count}} users still belong to this department. Reassign them first.',
  'pages.department.deleteConfirm': 'Delete department "{{name}}"?',
  'pages.department.deleteDescription':
    'Only departments without sub-departments or linked users can be deleted.',
  'pages.department.createSuccess': 'Department created',
  'pages.department.updateSuccess': 'Department updated',
  'pages.department.deleteSuccess': 'Department deleted',
  'pages.department.operationFailed': 'Department operation failed',
  'pages.department.loadFailed': 'Failed to load the department tree. Retry.',

  // Orders (first DataScoped business resource; visibility filtered server-side)
  'pages.order.title': 'Orders',
  'pages.order.loadFailed': 'Failed to load orders. Click refresh to retry.',
  'pages.order.paginationTotal': '{{range}} / {{total}} items',
  'pages.order.colTitle': 'Title',
  'pages.order.colAmount': 'Amount',
  'pages.order.colStatus': 'Status',
  'pages.order.colOwner': 'Owner',
  'pages.order.colDept': 'Department',
  'pages.order.colCreatedAt': 'Created At',
  'pages.order.colRemark': 'Remark',
  'pages.order.status.pending': 'Pending',
  'pages.order.status.processing': 'Processing',
  'pages.order.status.completed': 'Completed',
  'pages.order.status.cancelled': 'Cancelled',
  'pages.order.createTitle': 'New Order',
  'pages.order.editTitle': 'Edit Order',
  'pages.order.titleRequired': 'Please enter the order title',
  'pages.order.amountRequired': 'Please enter an amount no less than 0',
  'pages.order.statusRequired': 'Please select the order status',
  'pages.order.createSuccess': 'Order created',
  'pages.order.updateSuccess': 'Order updated',
  'pages.order.deleteSuccess': 'Order deleted',
  'pages.order.deleteConfirm': 'Delete this order?',
  'pages.order.ownershipHint':
    'Order ownership (owner/department) is snapshotted at creation and never changes afterwards.',
  'pages.order.stats.title': 'Order Statistics',
  'pages.order.stats.currentScope': 'Scope',
  'pages.order.stats.viewScoped': 'My scope',
  'pages.order.stats.viewGlobal': 'Company-wide (exempted)',
  'pages.order.stats.totalCount': 'Total orders',
  'pages.order.stats.totalAmount': 'Total amount',
  'pages.order.stats.byStatus': 'By status',
  'pages.order.stats.byDept': 'By department',
  'pages.order.stats.noData': 'No orders in the current scope',
  'pages.role.permissionsTotal': '{{total}} permissions',
  // 通用 Popconfirm 弹窗
  'common.backHome': 'Back to Home',
  'common.name': 'Name',
  'common.email': 'Email',
  'common.language': 'Language',
  'common.status': 'Status',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.actions': 'Actions',
  'common.displayName': 'Display Name',
  'common.description': 'Description',
  'common.isEditable': 'Editable',
  'common.isDeletable': 'Deletable',
  'common.createdAt': 'Created At',
  'common.updatedAt': 'Updated At',
  'common.edit': 'Edit',
  'common.delete': 'Delete',
  'common.save': 'Save',
  'common.close': 'Close',
  'common.retry': 'Retry',
  'common.confirm.content': '确定要执行此操作吗？',
  'common.cancel': '取消',
  'common.ok': '确定'
};

const enUSLocal = {
  lang: 'English',
  ...settingDrawer
};

export default enUSLocal;
