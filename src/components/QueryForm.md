# QueryForm 通用搜索组件

`/list/table-list`、用户管理、角色管理和权限管理共用 `QueryForm.tsx`。
页面配置 `fields`，通过 `onQuery` 调用自己的列表接口即可。

```tsx
import QueryForm, {
  FieldType,
  type QueryFormField
} from '@/components/QueryForm';

type SearchValues = { name?: string; is_active?: 'true' | 'false' };

const fields: QueryFormField[] = [
  {
    type: FieldType.input,
    formItem: { name: 'name', label: '姓名' },
    filed: { allowClear: true, placeholder: '请输入姓名' }
  },
  {
    type: FieldType.select,
    formItem: { name: 'is_active', label: '状态' },
    filed: {
      allowClear: true,
      placeholder: '全部',
      options: [
        { value: 'true', label: '启用' },
        { value: 'false', label: '禁用' }
      ]
    }
  }
];

<QueryForm<SearchValues>
  fields={fields}
  isFetching={loading}
  onQuery={values => setQueryParams({ ...values, page: 1, pageSize })}
  onReset={() => setQueryParams({ page: 1, pageSize: 10 })}
/>;
```

- `formItem` 接收 Ant Design `Form.Item` 配置，`name` 对应接口参数名。
- `filed` 接收对应控件的属性，沿用原组件的属性名称。`QueryFormFileds` 类型别名仍可使用。
- 支持输入框、下拉框、级联选择、开关、日期／时间及范围、滑块。
- 提交时去除字符串首尾空格，省略空字符串、`null` 和 `undefined`，保留 `false` 和 `0`。
- 字段根据屏幕宽度排列；展开后填写的条件在收起时仍参与搜索，重置会一起清除。
- `initialValues` 可配置初始条件，重置恢复初始值；页面通过 `onReset` 同步请求条件。
- 搜索和重置按钮支持中英文，加载状态通过 `isFetching` 控制。

分页、刷新和保存后的重新查询都应保留当前搜索参数。改变条件或每页数量时回到第一页。
