// ════════════════════════════════════════════════════════════
// 📊 VARIANCE DASHBOARD - COMPLETE BACKEND JAVASCRIPT
// File: apple/apple/page/variance_dashboard/variance_dashboard.js
// Professional variance analytics dashboard with beautiful visualizations
// ════════════════════════════════════════════════════════════

frappe.pages['variance-dashboard'].on_page_load = function(wrapper) {
    let page = frappe.ui.make_app_page({
        parent: wrapper,
        title: '📊 Variance Dashboard',
        single_column: false
    });

    new VarianceDashboard(page);
};

class VarianceDashboard {
    constructor(page) {
        this.page = page;
        this.wrapper = $(this.page.body);
        this.filters = {
            production: null,  // Single production mode
            from_date: frappe.datetime.add_days(frappe.datetime.nowdate(), -30),
            to_date: frappe.datetime.nowdate()
        };
        this.mode = 'historical';  // 'production' or 'historical'
        
        this.setup_page();
        this.setup_filters();
        this.load_dashboard();
    }

    setup_page() {
        // Apply beautiful gradient background
        this.wrapper.html(`
            <div class="variance-dashboard-container" style="
                min-height: 100vh;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                padding: 20px;">
                
                <!-- Main Content -->
                <div class="dashboard-content" style="
                    max-width: 1600px;
                    margin: 0 auto;">
                    
                    <!-- KPI Cards Section -->
                    <div id="kpi-section" class="dashboard-section" style="margin-bottom: 24px;"></div>
                    
                    <!-- Charts Row 1 -->
                    <div class="row" style="margin-bottom: 24px;">
                        <div class="col-md-8">
                            <div class="dashboard-card" id="trend-chart"></div>
                        </div>
                        <div class="col-md-4">
                            <div class="dashboard-card" id="status-chart"></div>
                        </div>
                    </div>
                    
                    <!-- Charts Row 2 -->
                    <div class="row" style="margin-bottom: 24px;">
                        <div class="col-md-6">
                            <div class="dashboard-card" id="top-items-chart"></div>
                        </div>
                        <div class="col-md-6">
                            <div class="dashboard-card" id="operator-performance-chart"></div>
                        </div>
                    </div>
                    
                    <!-- Tables Section -->
                    <div class="row">
                        <div class="col-md-6">
                            <div class="dashboard-card" id="product-analysis-table"></div>
                        </div>
                        <div class="col-md-6">
                            <div class="dashboard-card" id="critical-alerts-table"></div>
                        </div>
                    </div>
                </div>
            </div>
        `);

        // Add CSS for dashboard cards
        $('head').append(`
            <style>
                .dashboard-card {
                    background: white;
                    border-radius: 16px;
                    padding: 24px;
                    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
                    height: 100%;
                }
                
                .dashboard-card h3 {
                    margin: 0 0 20px 0;
                    font-size: 18px;
                    font-weight: 800;
                    color: #1e293b;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }
                
                .kpi-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
                    gap: 20px;
                }
                
                .kpi-card {
                    background: rgba(255, 255, 255, 0.95);
                    border-radius: 16px;
                    padding: 24px;
                    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
                    transition: all 0.3s ease;
                    position: relative;
                    overflow: hidden;
                }
                
                .kpi-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.2);
                }
                
                .kpi-card .icon {
                    font-size: 48px;
                    position: absolute;
                    top: -10px;
                    right: -10px;
                    opacity: 0.1;
                }
                
                .kpi-card .label {
                    font-size: 11px;
                    font-weight: 600;
                    color: #64748b;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    margin-bottom: 8px;
                }
                
                .kpi-card .value {
                    font-size: 36px;
                    font-weight: 900;
                    line-height: 1;
                    margin-bottom: 8px;
                }
                
                .kpi-card .subtitle {
                    font-size: 12px;
                    color: #64748b;
                }
                
                .data-table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 16px;
                }
                
                .data-table thead {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                }
                
                .data-table th {
                    padding: 12px;
                    text-align: left;
                    font-size: 11px;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }
                
                .data-table td {
                    padding: 12px;
                    border-bottom: 1px solid #e5e7eb;
                    font-size: 13px;
                }
                
                .data-table tbody tr:hover {
                    background: #f8fafc;
                }
                
                .status-badge {
                    display: inline-block;
                    padding: 4px 12px;
                    border-radius: 12px;
                    font-size: 11px;
                    font-weight: 700;
                    text-transform: uppercase;
                }
                
                .loading-overlay {
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(0, 0, 0, 0.5);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 9999;
                }
                
                .loading-spinner {
                    width: 60px;
                    height: 60px;
                    border: 6px solid #fff;
                    border-top-color: transparent;
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                }
                
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            </style>
        `);
    }

    setup_filters() {
        // Add Production filter (triggers single production mode)
        this.production_field = this.page.add_field({
            fieldtype: 'Link',
            fieldname: 'production',
            label: __('Production Order'),
            options: 'Production',
            placeholder: __('Leave blank for historical view'),
            onchange: () => {
                this.filters.production = this.production_field.get_value();
                this.mode = this.filters.production ? 'production' : 'historical';
                
                // Update date field visibility
                if (this.mode === 'production') {
                    this.from_date_field.df.hidden = 1;
                    this.to_date_field.df.hidden = 1;
                    this.from_date_field.refresh();
                    this.to_date_field.refresh();
                } else {
                    this.from_date_field.df.hidden = 0;
                    this.to_date_field.df.hidden = 0;
                    this.from_date_field.refresh();
                    this.to_date_field.refresh();
                }
                
                this.load_dashboard();
            }
        });

        // Add date filters (only visible in historical mode)
        this.from_date_field = this.page.add_field({
            fieldtype: 'Date',
            fieldname: 'from_date',
            label: __('From Date'),
            default: this.filters.from_date,
            onchange: () => {
                this.filters.from_date = this.from_date_field.get_value();
                if (this.mode === 'historical') {
                    this.load_dashboard();
                }
            }
        });

        this.to_date_field = this.page.add_field({
            fieldtype: 'Date',
            fieldname: 'to_date',
            label: __('To Date'),
            default: this.filters.to_date,
            onchange: () => {
                this.filters.to_date = this.to_date_field.get_value();
                if (this.mode === 'historical') {
                    this.load_dashboard();
                }
            }
        });

        // Add mode indicator
        this.page.add_inner_button(__('📊 Historical Mode'), () => {
            this.switch_to_historical_mode();
        }, __('Mode'));

        // Add refresh button
        this.page.set_secondary_action(__('🔄 Refresh'), () => {
            this.load_dashboard();
        });

        // Add export button
        this.page.add_action_icon('printer', () => {
            this.export_dashboard();
        }, __('Export Dashboard'));
    }
    
    switch_to_historical_mode() {
        this.production_field.set_value('');
        this.filters.production = null;
        this.mode = 'historical';
        this.from_date_field.df.hidden = 0;
        this.to_date_field.df.hidden = 0;
        this.from_date_field.refresh();
        this.to_date_field.refresh();
        this.load_dashboard();
    }

    show_loading() {
        $('body').append(`
            <div class="loading-overlay">
                <div class="loading-spinner"></div>
            </div>
        `);
    }

    hide_loading() {
        $('.loading-overlay').remove();
    }

    load_dashboard() {
        this.show_loading();

        frappe.call({
            method: 'apple.apple.page.variance_dashboard.variance_dashboard.get_dashboard_data',
            args: {
                production: this.filters.production || null,
                filters: {
                    from_date: this.filters.from_date,
                    to_date: this.filters.to_date
                }
            },
            callback: (r) => {
                this.hide_loading();
                
                if (r.message) {
                    this.data = r.message;
                    this.mode = r.message.mode || this.mode;
                    
                    // Update page title based on mode
                    this.update_page_title();
                    
                    this.render_dashboard();
                } else {
                    frappe.msgprint({
                        title: __('Error'),
                        message: __('Failed to load dashboard data'),
                        indicator: 'red'
                    });
                }
            },
            error: () => {
                this.hide_loading();
                frappe.msgprint({
                    title: __('Error'),
                    message: __('Failed to load dashboard data'),
                    indicator: 'red'
                });
            }
        });
    }
    
    update_page_title() {
        if (this.mode === 'production' && this.data.production_info) {
            const info = this.data.production_info;
            this.page.set_title(`📊 Variance Analysis: ${info.production}`);
            this.page.set_indicator(`${info.finished_item}`, 'blue');
        } else {
            this.page.set_title('📊 Variance Dashboard');
            this.page.set_indicator('Historical View', 'green');
        }
    }

    render_dashboard() {
        // Render production info header if in production mode
        if (this.mode === 'production' && this.data.production_info) {
            this.render_production_header();
        }
        
        this.render_kpis();
        this.render_trend_chart();
        this.render_status_chart();
        this.render_top_items_chart();
        this.render_operator_performance_chart();
        this.render_product_analysis_table();
        this.render_critical_alerts_table();
    }
    
    render_production_header() {
        $('.production-header-card').remove();
        
        const info = this.data.production_info;
        const statusColor = {
            'Draft': '#94a3b8',
            'Submitted': '#3b82f6',
            'In Process': '#f59e0b',
            'Completed': '#10b981',
            'Cancelled': '#ef4444'
        }[info.status] || '#64748b';
        
        const headerCard = $(`
            <div class="production-header-card" style="
                background: white;
                border: 2px solid ${statusColor};
                border-radius: 16px;
                padding: 24px;
                margin-bottom: 24px;
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);">
                
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <h2 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 900; color: #1e293b;">
                            🏭 ${info.production}
                        </h2>
                        <div style="font-size: 16px; color: #64748b; margin-bottom: 16px;">
                            <strong>${info.finished_item}</strong> - ${info.finished_item_name}
                        </div>
                        
                        <div style="display: grid; grid-template-columns: repeat(4, auto); gap: 24px; font-size: 13px;">
                            <div>
                                <div style="color: #64748b; margin-bottom: 4px;">Planned Qty</div>
                                <div style="font-size: 20px; font-weight: 700; color: #3b82f6;">${flt(info.planned_qty).toFixed(0)}</div>
                            </div>
                            <div>
                                <div style="color: #64748b; margin-bottom: 4px;">Produced Qty</div>
                                <div style="font-size: 20px; font-weight: 700; color: #10b981;">${flt(info.produced_qty).toFixed(0)}</div>
                            </div>
                            <div>
                                <div style="color: #64748b; margin-bottom: 4px;">Work Orders</div>
                                <div style="font-size: 20px; font-weight: 700; color: #8b5cf6;">${info.work_order_count}</div>
                            </div>
                            <div>
                                <div style="color: #64748b; margin-bottom: 4px;">Consumptions</div>
                                <div style="font-size: 20px; font-weight: 700; color: #f59e0b;">${info.consumption_count}</div>
                            </div>
                        </div>
                    </div>
                    
                    <div style="text-align: right;">
                        <div style="
                            display: inline-block;
                            padding: 8px 20px;
                            border-radius: 20px;
                            background: ${statusColor}20;
                            border: 2px solid ${statusColor};
                            color: ${statusColor};
                            font-weight: 700;
                            font-size: 14px;
                            margin-bottom: 12px;">
                            ${info.status}
                        </div>
                        <div style="font-size: 12px; color: #64748b;">
                            <strong>Date:</strong> ${frappe.datetime.str_to_user(info.posting_date)}
                        </div>
                        <div style="font-size: 12px; color: #64748b;">
                            <strong>BOM:</strong> ${info.bom || 'N/A'}
                        </div>
                    </div>
                </div>
            </div>
        `);
        
        $('#kpi-section').before(headerCard);
    }

    render_kpis() {
        const kpis = this.data.kpis;
        
        const kpi_cards = [
            {
                icon: '📊',
                label: 'Total Productions',
                value: kpis.total_productions || 0,
                subtitle: `${flt(kpis.total_units_produced).toFixed(0)} units produced`,
                color: '#667eea'
            },
            {
                icon: '💰',
                label: 'Total Variance Cost',
                value: format_currency(kpis.total_variance_cost || 0),
                subtitle: `${flt(kpis.avg_variance_pct).toFixed(2)}% average`,
                color: this.get_variance_color(kpis.total_variance_cost)
            },
            {
                icon: '✅',
                label: 'Quality Rate',
                value: `${flt(kpis.quality_rate).toFixed(1)}%`,
                subtitle: `${kpis.within_tolerance || 0} within tolerance`,
                color: '#10b981'
            },
            {
                icon: '⚠️',
                label: 'Problem Cases',
                value: (kpis.major_variance || 0) + (kpis.critical_variance || 0),
                subtitle: `${kpis.critical_variance || 0} critical, ${kpis.major_variance || 0} major`,
                color: '#ef4444'
            },
            {
                icon: '📈',
                label: 'Unfavorable Variance',
                value: format_currency(kpis.unfavorable_variance || 0),
                subtitle: 'Over-consumption',
                color: '#f59e0b'
            },
            {
                icon: '📉',
                label: 'Favorable Variance',
                value: format_currency(kpis.favorable_variance || 0),
                subtitle: 'Under-consumption',
                color: '#8b5cf6'
            }
        ];

        let html = '<div class="kpi-grid">';
        
        kpi_cards.forEach(card => {
            html += `
                <div class="kpi-card" style="border-top: 4px solid ${card.color};">
                    <div class="icon">${card.icon}</div>
                    <div class="label">${card.label}</div>
                    <div class="value" style="color: ${card.color};">${card.value}</div>
                    <div class="subtitle">${card.subtitle}</div>
                </div>
            `;
        });
        
        html += '</div>';
        
        $('#kpi-section').html(html);
    }

    render_trend_chart() {
        const trend_data = this.data.trend || [];
        
        if (trend_data.length === 0) {
            $('#trend-chart').html(`
                <h3>📈 Variance Trend</h3>
                <div style="text-align: center; padding: 40px; color: #64748b;">
                    No data available for the selected period
                </div>
            `);
            return;
        }

        const chartData = {
            labels: trend_data.map(d => d.month_label),
            datasets: [
                {
                    label: 'Variance Cost',
                    data: trend_data.map(d => flt(d.total_variance)),
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    tension: 0.4,
                    fill: true
                },
                {
                    label: 'Production Count',
                    data: trend_data.map(d => d.production_count),
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    tension: 0.4,
                    fill: true,
                    yAxisID: 'y1'
                }
            ]
        };

        $('#trend-chart').html(`
            <h3>📈 Variance Trend (Last ${trend_data.length} Months)</h3>
            <canvas id="trend-canvas"></canvas>
        `);

        new Chart(document.getElementById('trend-canvas'), {
            type: 'line',
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: true,
                aspectRatio: 2.5,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            font: {
                                size: 12,
                                weight: 'bold'
                            }
                        }
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    }
                },
                scales: {
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: {
                            display: true,
                            text: 'Variance Cost',
                            font: { weight: 'bold' }
                        }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: {
                            display: true,
                            text: 'Production Count',
                            font: { weight: 'bold' }
                        },
                        grid: {
                            drawOnChartArea: false
                        }
                    }
                }
            }
        });
    }

    render_status_chart() {
        const kpis = this.data.kpis;
        
        const chartData = {
            labels: ['Within Tolerance', 'Minor', 'Major', 'Critical'],
            datasets: [{
                data: [
                    kpis.within_tolerance || 0,
                    kpis.minor_variance || 0,
                    kpis.major_variance || 0,
                    kpis.critical_variance || 0
                ],
                backgroundColor: [
                    '#10b981',
                    '#f59e0b',
                    '#f97316',
                    '#ef4444'
                ],
                borderWidth: 0
            }]
        };

        $('#status-chart').html(`
            <h3>🎯 Variance Status Distribution</h3>
            <canvas id="status-canvas"></canvas>
        `);

        new Chart(document.getElementById('status-canvas'), {
            type: 'doughnut',
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: true,
                aspectRatio: 1.5,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            font: {
                                size: 12,
                                weight: 'bold'
                            },
                            padding: 15
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = ((context.parsed / total) * 100).toFixed(1);
                                return `${context.label}: ${context.parsed} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    render_top_items_chart() {
        const items = this.data.top_items || [];
        
        if (items.length === 0) {
            $('#top-items-chart').html(`
                <h3>📦 Top Variance Items</h3>
                <div style="text-align: center; padding: 40px; color: #64748b;">
                    No variance items found
                </div>
            `);
            return;
        }

        const chartData = {
            labels: items.map(item => item.item_code),
            datasets: [{
                label: 'Total Variance Cost',
                data: items.map(item => Math.abs(flt(item.total_variance_cost))),
                backgroundColor: items.map(item => 
                    item.total_variance_cost > 0 ? 'rgba(239, 68, 68, 0.8)' : 'rgba(16, 185, 129, 0.8)'
                ),
                borderColor: items.map(item => 
                    item.total_variance_cost > 0 ? '#ef4444' : '#10b981'
                ),
                borderWidth: 2
            }]
        };

        $('#top-items-chart').html(`
            <h3>📦 Top 10 Variance Items</h3>
            <canvas id="items-canvas"></canvas>
        `);

        new Chart(document.getElementById('items-canvas'), {
            type: 'bar',
            data: chartData,
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: true,
                aspectRatio: 1.2,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            title: function(context) {
                                return items[context[0].dataIndex].item_name;
                            },
                            label: function(context) {
                                const item = items[context.dataIndex];
                                return [
                                    `Variance: ${format_currency(item.total_variance_cost)}`,
                                    `Times Used: ${item.times_used}`,
                                    `Avg %: ${flt(item.avg_variance_pct).toFixed(2)}%`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Variance Cost',
                            font: { weight: 'bold' }
                        }
                    }
                }
            }
        });
    }

    render_operator_performance_chart() {
        const operators = this.data.operator_performance || [];
        
        if (operators.length === 0) {
            $('#operator-performance-chart').html(`
                <h3>👷 Operator Performance</h3>
                <div style="text-align: center; padding: 40px; color: #64748b;">
                    No operator data available
                </div>
            `);
            return;
        }

        const chartData = {
            labels: operators.map(op => op.operator_name || op.operator),
            datasets: [{
                label: 'Efficiency Score',
                data: operators.map(op => flt(op.efficiency_score)),
                backgroundColor: 'rgba(102, 126, 234, 0.8)',
                borderColor: '#667eea',
                borderWidth: 2
            }]
        };

        $('#operator-performance-chart').html(`
            <h3>👷 Operator Performance (Top ${operators.length})</h3>
            <canvas id="operator-canvas"></canvas>
        `);

        new Chart(document.getElementById('operator-canvas'), {
            type: 'bar',
            data: chartData,
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: true,
                aspectRatio: 1.2,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const op = operators[context.dataIndex];
                                return [
                                    `Efficiency: ${flt(op.efficiency_score).toFixed(1)}%`,
                                    `Productions: ${op.production_count}`,
                                    `Perfect Count: ${op.perfect_count}`,
                                    `Problem Count: ${op.problem_count}`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        min: 0,
                        max: 100,
                        title: {
                            display: true,
                            text: 'Efficiency Score (%)',
                            font: { weight: 'bold' }
                        }
                    }
                }
            }
        });
    }

    render_product_analysis_table() {
        const products = this.data.product_analysis || [];
        
        let html = `
            <h3>🏭 Finished Product Analysis</h3>
            <div style="max-height: 400px; overflow-y: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Product</th>
                            <th style="text-align: right;">Productions</th>
                            <th style="text-align: right;">Total Produced</th>
                            <th style="text-align: right;">Variance</th>
                            <th style="text-align: right;">Avg %</th>
                            <th style="text-align: center;">Quality Rate</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        if (products.length === 0) {
            html += `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 40px; color: #64748b;">
                        No product data available
                    </td>
                </tr>
            `;
        } else {
            products.forEach(product => {
                const variance_color = this.get_variance_color(product.total_variance);
                const quality_color = product.quality_rate >= 80 ? '#10b981' : '#ef4444';
                
                html += `
                    <tr>
                        <td>
                            <strong>${product.finished_item}</strong><br>
                            <small style="color: #64748b;">${product.item_name || ''}</small>
                        </td>
                        <td style="text-align: right;">${product.production_count}</td>
                        <td style="text-align: right;">${flt(product.total_produced).toFixed(0)}</td>
                        <td style="text-align: right; color: ${variance_color}; font-weight: 700;">
                            ${format_currency(product.total_variance)}
                        </td>
                        <td style="text-align: right;">${flt(product.avg_variance_pct).toFixed(2)}%</td>
                        <td style="text-align: center;">
                            <span class="status-badge" style="background: ${quality_color}20; color: ${quality_color};">
                                ${flt(product.quality_rate).toFixed(1)}%
                            </span>
                        </td>
                    </tr>
                `;
            });
        }
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
        
        $('#product-analysis-table').html(html);
    }

    render_critical_alerts_table() {
        const alerts = this.data.critical_alerts || [];
        
        let html = `
            <h3>🚨 Critical Alerts (Last 7 Days)</h3>
            <div style="max-height: 400px; overflow-y: auto;">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Production</th>
                            <th>Product</th>
                            <th style="text-align: right;">Variance</th>
                            <th style="text-align: center;">Status</th>
                            <th style="text-align: center;">Adjusted</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        if (alerts.length === 0) {
            html += `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 40px; color: #10b981;">
                        ✅ No critical alerts - Everything is under control!
                    </td>
                </tr>
            `;
        } else {
            alerts.forEach(alert => {
                const status_color = alert.variance_status === 'Critical Variance' ? '#ef4444' : '#f97316';
                const adjusted_badge = alert.adjustment_posted ? 
                    '<span style="color: #10b981;">✓</span>' : 
                    '<span style="color: #ef4444;">✗</span>';
                
                html += `
                    <tr onclick="frappe.set_route('Form', 'Production Material Consumption', '${alert.name}')" style="cursor: pointer;">
                        <td>${frappe.datetime.str_to_user(alert.posting_date)}</td>
                        <td>
                            <a href="/app/production/${alert.production}">${alert.production}</a>
                        </td>
                        <td>
                            <strong>${alert.finished_item}</strong><br>
                            ${alert.operator ? `<small style="color: #64748b;">Op: ${alert.operator}</small>` : ''}
                        </td>
                        <td style="text-align: right; font-weight: 700; color: ${status_color};">
                            ${format_currency(alert.total_variance_cost)}<br>
                            <small>${flt(alert.variance_percentage).toFixed(2)}%</small>
                        </td>
                        <td style="text-align: center;">
                            <span class="status-badge" style="background: ${status_color}20; color: ${status_color};">
                                ${alert.variance_status}
                            </span>
                        </td>
                        <td style="text-align: center; font-size: 18px;">
                            ${adjusted_badge}
                        </td>
                    </tr>
                `;
            });
        }
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
        
        $('#critical-alerts-table').html(html);
    }

    get_variance_color(variance) {
        return flt(variance) > 0 ? '#ef4444' : '#10b981';
    }

    export_dashboard() {
        frappe.msgprint({
            title: __('Export Dashboard'),
            message: __('Dashboard export functionality will be available soon!'),
            indicator: 'blue'
        });
    }
}

console.log('✅ Variance Dashboard - Complete JavaScript Loaded!');